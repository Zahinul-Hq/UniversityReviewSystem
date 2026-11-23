import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  hash: vi.fn(),
  authMailer: {
    assertConfigured: vi.fn(),
    sendVerificationEmail: vi.fn(),
  },
  authQueries: {
    listUniversityDepartments: vi.fn(),
    findExistingUser: vi.fn(),
    findActiveUniversityDepartment: vi.fn(),
    createUserWithVerificationToken: vi.fn(),
    deleteUnverifiedUser: vi.fn(),
    deleteExpiredUnverifiedUsers: vi.fn(),
    findValidVerificationToken: vi.fn(),
    completeProfileWithVerificationToken: vi.fn(),
    findUserForEmailVerification: vi.fn(),
    createEmailVerificationToken: vi.fn(),
    setUserRole: vi.fn(),
  },
}));

vi.mock("argon2", () => ({
  default: {
    hash: mocks.hash,
  },
}));
vi.mock("../src/modules/auth/auth.mailer.js", () => ({
  authMailer: mocks.authMailer,
}));
vi.mock("../src/db/queries/signup.queries.js", () => ({
  signupQueries: mocks.authQueries,
}));
vi.mock("../src/db/queries/login.queries.js", () => ({
  loginQueries: mocks.authQueries,
}));

import { SignupService } from "../src/modules/auth/signup/signup.service.js";

describe("SignupService", () => {
  const service = new SignupService();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.authMailer.assertConfigured.mockReturnValue(undefined);
    mocks.authQueries.deleteExpiredUnverifiedUsers.mockResolvedValue(undefined);
  });

  it("lists active university departments", async () => {
    const mockDepartments = [
      {
        universityDepartmentId: "ud-1",
        universityName: "University A",
        departmentName: "Computer Science",
      },
    ];
    mocks.authQueries.listUniversityDepartments.mockResolvedValue(mockDepartments);

    const result = await service.listUniversityDepartments();
    expect(result).toBe(mockDepartments);
    expect(mocks.authQueries.listUniversityDepartments).toHaveBeenCalledTimes(1);
  });

  it("purges expired unverified users before checking duplicate emails during registration", async () => {
    mocks.authQueries.findExistingUser.mockResolvedValue([{ userId: "user-1" }]);

    await expect(
      service.register({
        emailAddress: "student@example.com",
        password: "ValidPass1!",
        confirmPassword: "ValidPass1!",
      }),
    ).rejects.toMatchObject({ statusCode: 409 });

    expect(mocks.authQueries.deleteExpiredUnverifiedUsers).toHaveBeenCalledTimes(1);
  });

  it("maps a concurrent unique-constraint conflict to 409", async () => {
    mocks.authQueries.findExistingUser.mockResolvedValue([]);
    mocks.hash.mockResolvedValue("password-hash");
    mocks.authQueries.createUserWithVerificationToken.mockRejectedValue({
      code: "23505",
    });

    await expect(
      service.register({
        emailAddress: "student@example.com",
        password: "ValidPass1!",
        confirmPassword: "ValidPass1!",
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("validates registration field formats (email, password strength, password confirmation)", async () => {
    await expect(
      service.register({
        emailAddress: "invalid-email",
        password: "ValidPass1!",
        confirmPassword: "ValidPass1!",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      service.register({
        emailAddress: "student@example.com",
        password: "weak",
        confirmPassword: "weak",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      service.register({
        emailAddress: "student@example.com",
        password: "ValidPass1!",
        confirmPassword: "DifferentPass1!",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("successfully registers a user and triggers verification email", async () => {
    mocks.authQueries.findExistingUser.mockResolvedValue([]);
    mocks.hash.mockResolvedValue("password-hash");
    mocks.authQueries.createUserWithVerificationToken.mockResolvedValue({
      userId: "user-new-1",
    });
    mocks.authMailer.sendVerificationEmail.mockResolvedValue(undefined);

    const result = await service.register({
      emailAddress: "new.student@example.com",
      password: "StrongPassword1!",
      confirmPassword: "StrongPassword1!",
    });

    expect(result).toEqual({
      message:
        "Check your email for a verification link and follow the instructions to verify your account",
    });
    expect(mocks.authQueries.deleteExpiredUnverifiedUsers).toHaveBeenCalledTimes(1);
    expect(mocks.authQueries.createUserWithVerificationToken).toHaveBeenCalledTimes(1);
    expect(mocks.authMailer.sendVerificationEmail).toHaveBeenCalledTimes(1);
    expect(mocks.authQueries.deleteUnverifiedUser).not.toHaveBeenCalled();
  });

  it("rolls back the unverified user if sending the verification email fails", async () => {
    mocks.authQueries.findExistingUser.mockResolvedValue([]);
    mocks.hash.mockResolvedValue("password-hash");
    mocks.authQueries.createUserWithVerificationToken.mockResolvedValue({
      userId: "user-rollback-1",
    });
    mocks.authQueries.deleteUnverifiedUser.mockResolvedValue(undefined);
    mocks.authMailer.sendVerificationEmail.mockRejectedValue(
      new Error("Resend unavailable"),
    );

    await expect(
      service.register({
        emailAddress: "new.student@example.com",
        password: "StrongPassword1!",
        confirmPassword: "StrongPassword1!",
      }),
    ).rejects.toThrow("Resend unavailable");

    expect(mocks.authQueries.deleteUnverifiedUser).toHaveBeenCalledWith(
      "user-rollback-1",
    );
  });

  it("validates the verification token without verifying the email yet", async () => {
    const token = "verification-token";
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 20 * 60 * 1000);
    mocks.authQueries.findValidVerificationToken.mockResolvedValue([
      {
        emailVerificationTokenId: "tok-1",
        userId: "user-1",
        expiresAt,
      },
    ]);

    await expect(service.verifyEmail(token)).resolves.toEqual({
      message:
        "Verification link is valid. Complete your profile to verify your account.",
      valid: true,
      expiresAt,
    });
    expect(mocks.authQueries.deleteExpiredUnverifiedUsers).toHaveBeenCalledTimes(1);
    expect(mocks.authQueries.findValidVerificationToken).toHaveBeenCalledWith(
      tokenHash,
    );
    expect(
      mocks.authQueries.completeProfileWithVerificationToken,
    ).not.toHaveBeenCalled();
  });

  it("throws 400 if verification link is invalid or expired", async () => {
    mocks.authQueries.findValidVerificationToken.mockResolvedValue([]);

    await expect(service.verifyEmail("expired-token")).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(mocks.authQueries.deleteExpiredUnverifiedUsers).toHaveBeenCalledTimes(1);
  });

  it("validates token and username format when completing profile", async () => {
    await expect(
      service.completeProfile({
        token: "",
        username: "student.1",
        universityDepartmentId: "department-1",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      service.completeProfile({
        token: "valid-token",
        username: "ab",
        universityDepartmentId: "department-1",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      service.completeProfile({
        token: "valid-token",
        username: "student@bad",
        universityDepartmentId: "department-1",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("rejects profile completion when verification token is invalid or expired", async () => {
    mocks.authQueries.findActiveUniversityDepartment.mockResolvedValue([
      { universityDepartmentId: "department-1" },
    ]);
    mocks.authQueries.completeProfileWithVerificationToken.mockResolvedValue({
      status: "invalid_token",
    });

    await expect(
      service.completeProfile({
        token: "expired-token",
        username: "student.1",
        universityDepartmentId: "department-1",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("rejects profile completion when username is already taken without consuming token", async () => {
    mocks.authQueries.findActiveUniversityDepartment.mockResolvedValue([
      { universityDepartmentId: "department-1" },
    ]);
    mocks.authQueries.completeProfileWithVerificationToken.mockResolvedValue({
      status: "username_taken",
    });

    await expect(
      service.completeProfile({
        token: "valid-token",
        username: "student.1",
        universityDepartmentId: "department-1",
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("atomically verifies email and completes profile with a valid token", async () => {
    const token = "valid-token";
    const tokenHash = createHash("sha256").update(token).digest("hex");
    mocks.authQueries.findActiveUniversityDepartment.mockResolvedValue([
      { universityDepartmentId: "department-1" },
    ]);
    mocks.authQueries.completeProfileWithVerificationToken.mockResolvedValue({
      status: "completed",
      user: {
        userId: "user-1",
        username: "student.1",
        emailAddress: "student@example.com",
        universityDepartmentId: "department-1",
        isVerified: false,
        role: "user",
      },
    });

    await expect(
      service.completeProfile({
        token,
        username: "student.1",
        universityDepartmentId: "department-1",
      }),
    ).resolves.toEqual({
      userId: "user-1",
      username: "student.1",
      universityDepartmentId: "department-1",
      isVerified: false,
      role: "user",
      isProfileComplete: true,
    });
    expect(mocks.authQueries.deleteExpiredUnverifiedUsers).toHaveBeenCalledTimes(1);
    expect(
      mocks.authQueries.completeProfileWithVerificationToken,
    ).toHaveBeenCalledWith({
      tokenHash,
      username: "student.1",
      universityDepartmentId: "department-1",
    });
  });

  it("returns the same resend response when no matching account exists", async () => {
    mocks.authQueries.findUserForEmailVerification.mockResolvedValue([]);

    await expect(
      service.resendEmailVerification("student@example.com"),
    ).resolves.toEqual({
      message:
        "If that address has an unverified account, a verification email has been sent.",
    });
    expect(mocks.authQueries.deleteExpiredUnverifiedUsers).toHaveBeenCalledTimes(1);
    expect(mocks.authMailer.sendVerificationEmail).not.toHaveBeenCalled();
  });

  it("resends verification email when unverified account exists", async () => {
    mocks.authQueries.findUserForEmailVerification.mockResolvedValue([
      {
        userId: "user-1",
        emailAddress: "student@example.com",
        emailVerifiedAt: null,
      },
    ]);
    mocks.authQueries.createEmailVerificationToken.mockResolvedValue(undefined);
    mocks.authMailer.sendVerificationEmail.mockResolvedValue(undefined);

    const result = await service.resendEmailVerification("student@example.com");

    expect(result).toEqual({
      message:
        "If that address has an unverified account, a verification email has been sent.",
    });
    expect(mocks.authQueries.deleteExpiredUnverifiedUsers).toHaveBeenCalledTimes(1);
    expect(mocks.authMailer.sendVerificationEmail).toHaveBeenCalledWith(
      "student@example.com",
      expect.any(String),
    );
  });
});
