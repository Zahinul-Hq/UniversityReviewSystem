import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  hash: vi.fn(),
  authMailer: {
    assertConfigured: vi.fn(),
    sendPasswordResetEmail: vi.fn(),
  },
  passwordResetQueries: {
    deleteExpiredPasswordResetTokens: vi.fn(),
    findVerifiedUserByEmail: vi.fn(),
    createPasswordResetTokenWithEmail: vi.fn(),
    findValidPasswordResetToken: vi.fn(),
    resetPasswordWithToken: vi.fn(),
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
vi.mock("../src/db/queries/password-reset.queries.js", () => ({
  passwordResetQueries: mocks.passwordResetQueries,
}));

import { PasswordResetService } from "../src/modules/auth/password-reset/password-reset.service.js";

describe("PasswordResetService", () => {
  const service = new PasswordResetService();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.authMailer.assertConfigured.mockReturnValue(undefined);
    mocks.passwordResetQueries.deleteExpiredPasswordResetTokens.mockResolvedValue(
      undefined,
    );
  });

  it("rejects invalid email formats when requesting a password reset", async () => {
    await expect(
      service.requestPasswordReset("not-an-email"),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.authMailer.assertConfigured).not.toHaveBeenCalled();
  });

  it("returns the same generic message when no verified account exists", async () => {
    mocks.passwordResetQueries.findVerifiedUserByEmail.mockResolvedValue([]);

    await expect(
      service.requestPasswordReset("Unknown@Example.com"),
    ).resolves.toEqual({
      message:
        "If an account exists for that email address, a password reset link has been sent.",
    });

    expect(
      mocks.passwordResetQueries.deleteExpiredPasswordResetTokens,
    ).toHaveBeenCalledTimes(1);
    expect(
      mocks.passwordResetQueries.findVerifiedUserByEmail,
    ).toHaveBeenCalledWith("unknown@example.com");
    expect(
      mocks.passwordResetQueries.createPasswordResetTokenWithEmail,
    ).not.toHaveBeenCalled();
    expect(mocks.authMailer.sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it("creates a hashed token and sends the reset email atomically for a verified user", async () => {
    mocks.passwordResetQueries.findVerifiedUserByEmail.mockResolvedValue([
      {
        userId: "user-1",
        emailAddress: "student@example.com",
      },
    ]);
    mocks.authMailer.sendPasswordResetEmail.mockResolvedValue(undefined);
    mocks.passwordResetQueries.createPasswordResetTokenWithEmail.mockImplementation(
      async (_input, sendEmail: () => Promise<void>) => {
        await sendEmail();
      },
    );

    const result = await service.requestPasswordReset("Student@Example.com");

    expect(result).toEqual({
      message:
        "If an account exists for that email address, a password reset link has been sent.",
    });
    expect(
      mocks.passwordResetQueries.createPasswordResetTokenWithEmail,
    ).toHaveBeenCalledTimes(1);
    const [tokenInput] =
      mocks.passwordResetQueries.createPasswordResetTokenWithEmail.mock
        .calls[0];
    const [sentEmail, sentToken] =
      mocks.authMailer.sendPasswordResetEmail.mock.calls[0];

    expect(sentEmail).toBe("student@example.com");
    expect(tokenInput.userId).toBe("user-1");
    expect(tokenInput.tokenHash).toBe(
      createHash("sha256").update(sentToken).digest("hex"),
    );
    expect(tokenInput.expiresAt).toBeInstanceOf(Date);
  });

  it("delivers the password reset link to the entered institutional email when matched", async () => {
    mocks.passwordResetQueries.findVerifiedUserByEmail.mockResolvedValue([
      {
        userId: "user-1",
        emailAddress: "personal@gmail.com",
        eduMailAddress: "alice@g.bracu.ac.bd",
      },
    ]);
    mocks.authMailer.sendPasswordResetEmail.mockResolvedValue(undefined);
    mocks.passwordResetQueries.createPasswordResetTokenWithEmail.mockImplementation(
      async (_input, sendEmail: () => Promise<void>) => {
        await sendEmail();
      },
    );

    await service.requestPasswordReset("Alice@G.BRACU.AC.BD");

    expect(mocks.authMailer.sendPasswordResetEmail).toHaveBeenCalledWith(
      "alice@g.bracu.ac.bd",
      expect.any(String),
    );
  });

  it("propagates email delivery errors inside the atomic transaction so the token is rolled back", async () => {
    mocks.passwordResetQueries.findVerifiedUserByEmail.mockResolvedValue([
      {
        userId: "user-1",
        emailAddress: "student@example.com",
      },
    ]);
    mocks.authMailer.sendPasswordResetEmail.mockRejectedValue(
      new Error("Resend unavailable"),
    );
    mocks.passwordResetQueries.createPasswordResetTokenWithEmail.mockImplementation(
      async (_input, sendEmail: () => Promise<void>) => {
        await sendEmail();
      },
    );

    await expect(
      service.requestPasswordReset("student@example.com"),
    ).rejects.toThrow("Resend unavailable");
  });

  it("validates a reset token by SHA-256 hash without consuming it", async () => {
    const token = "reset-secret-token";
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 20 * 60 * 1000);
    mocks.passwordResetQueries.findValidPasswordResetToken.mockResolvedValue([
      {
        passwordResetTokenId: "reset-tok-1",
        userId: "user-1",
        expiresAt,
      },
    ]);

    await expect(service.verifyResetToken(token)).resolves.toEqual({
      message:
        "Password reset link is valid. Choose a new password to continue.",
      valid: true,
      expiresAt,
    });
    expect(
      mocks.passwordResetQueries.deleteExpiredPasswordResetTokens,
    ).toHaveBeenCalledTimes(1);
    expect(
      mocks.passwordResetQueries.findValidPasswordResetToken,
    ).toHaveBeenCalledWith(tokenHash);
    expect(
      mocks.passwordResetQueries.resetPasswordWithToken,
    ).not.toHaveBeenCalled();
  });

  it("throws 400 when verifying an empty, invalid, or expired reset token", async () => {
    await expect(service.verifyResetToken("   ")).rejects.toMatchObject({
      statusCode: 400,
    });

    mocks.passwordResetQueries.findValidPasswordResetToken.mockResolvedValue(
      [],
    );
    await expect(
      service.verifyResetToken("expired-token"),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("validates password policy and confirmation on resetPassword", async () => {
    await expect(
      service.resetPassword({
        token: "",
        password: "NewPassword1!",
        confirmPassword: "NewPassword1!",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      service.resetPassword({
        token: "valid-token",
        password: "weak",
        confirmPassword: "weak",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      service.resetPassword({
        token: "valid-token",
        password: "NewPassword1!",
        confirmPassword: "DifferentPassword1!",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("throws 400 when resetting with an invalid or expired token", async () => {
    mocks.hash.mockResolvedValue("new-password-hash");
    mocks.passwordResetQueries.resetPasswordWithToken.mockResolvedValue({
      status: "invalid_token",
    });

    await expect(
      service.resetPassword({
        token: "expired-token",
        password: "NewPassword1!",
        confirmPassword: "NewPassword1!",
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("hashes the new password and resets atomically with a valid token", async () => {
    const token = "valid-reset-token";
    const tokenHash = createHash("sha256").update(token).digest("hex");
    mocks.hash.mockResolvedValue("new-argon2-hash");
    mocks.passwordResetQueries.resetPasswordWithToken.mockResolvedValue({
      status: "reset",
      userId: "user-1",
    });

    await expect(
      service.resetPassword({
        token,
        password: "NewPassword1!",
        confirmPassword: "NewPassword1!",
      }),
    ).resolves.toEqual({
      message: "Your password has been reset. Sign in with your new password.",
    });

    expect(
      mocks.passwordResetQueries.deleteExpiredPasswordResetTokens,
    ).toHaveBeenCalledTimes(1);
    expect(mocks.hash).toHaveBeenCalledWith("NewPassword1!");
    expect(
      mocks.passwordResetQueries.resetPasswordWithToken,
    ).toHaveBeenCalledWith({
      tokenHash,
      hashedPassword: "new-argon2-hash",
    });
  });
});
