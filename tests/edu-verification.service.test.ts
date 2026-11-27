import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authMailer: {
    assertConfigured: vi.fn(),
    sendEduVerificationEmail: vi.fn(),
  },
  eduVerificationQueries: {
    deleteExpiredEduVerificationTokens: vi.fn(),
    listActiveUniversitiesWithDomains: vi.fn(),
    findUserEduVerificationContext: vi.fn(),
    findOtherUserByAnyEmail: vi.fn(),
    createEduVerificationTokenWithEmail: vi.fn(),
    findValidEduVerificationToken: vi.fn(),
    confirmEduEmailWithToken: vi.fn(),
  },
}));

vi.mock("../src/modules/auth/auth.mailer.js", () => ({
  authMailer: mocks.authMailer,
}));
vi.mock("../src/db/queries/edu-verification.queries.js", () => ({
  eduVerificationQueries: mocks.eduVerificationQueries,
}));

import { EduVerificationService } from "../src/modules/auth/edu-verification/edu-verification.service.js";

const BRACU_CONTEXT = {
  userId: "user-1",
  username: "student.1",
  emailVerifiedAt: new Date("2026-01-01T00:00:00Z"),
  eduMailAddress: null,
  isVerified: false,
  universityDepartmentId: "ud-1",
  university: {
    universityId: "uni-bracu",
    name: "BRAC University",
    shortName: "BRACU",
    isActive: true,
    eduMailDomains: ["bracu.ac.bd"],
  },
  departmentName: "Computer Science and Engineering",
  pendingVerification: null,
};

describe("EduVerificationService", () => {
  const service = new EduVerificationService();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.authMailer.assertConfigured.mockReturnValue(undefined);
    mocks.eduVerificationQueries.deleteExpiredEduVerificationTokens.mockResolvedValue(
      undefined,
    );
    mocks.eduVerificationQueries.listActiveUniversitiesWithDomains.mockResolvedValue(
      [],
    );
  });

  describe("getStatus", () => {
    it("throws 404 when the user is not found", async () => {
      mocks.eduVerificationQueries.findUserEduVerificationContext.mockResolvedValue(
        null,
      );

      await expect(service.getStatus("missing-user")).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it("returns unverified status with pending verification and accepted domains", async () => {
      const expiresAt = new Date(Date.now() + 20 * 60 * 1000);
      mocks.eduVerificationQueries.findUserEduVerificationContext.mockResolvedValue(
        {
          ...BRACU_CONTEXT,
          pendingVerification: {
            eduMailAddress: "alice@g.bracu.ac.bd",
            expiresAt,
          },
        },
      );

      await expect(service.getStatus("user-1")).resolves.toEqual({
        isVerified: false,
        eduMailAddress: null,
        university: {
          universityId: "uni-bracu",
          name: "BRAC University",
          shortName: "BRACU",
          eduMailDomains: ["bracu.ac.bd"],
        },
        departmentName: "Computer Science and Engineering",
        pendingVerification: {
          eduMailAddress: "alice@g.bracu.ac.bd",
          expiresAt,
        },
      });
    });

    it("hides pending verification once the user is verified", async () => {
      mocks.eduVerificationQueries.findUserEduVerificationContext.mockResolvedValue(
        {
          ...BRACU_CONTEXT,
          isVerified: true,
          eduMailAddress: "alice@g.bracu.ac.bd",
          pendingVerification: {
            eduMailAddress: "alice@g.bracu.ac.bd",
            expiresAt: new Date(),
          },
        },
      );

      const status = await service.getStatus("user-1");
      expect(status.isVerified).toBe(true);
      expect(status.eduMailAddress).toBe("alice@g.bracu.ac.bd");
      expect(status.pendingVerification).toBeNull();
    });
  });

  describe("requestVerification", () => {
    it("rejects malformed emails and '+' aliases before querying the database", async () => {
      await expect(
        service.requestVerification("user-1", "not-an-email"),
      ).rejects.toMatchObject({ statusCode: 400 });

      await expect(
        service.requestVerification("user-1", "alice+2@g.bracu.ac.bd"),
      ).rejects.toMatchObject({ statusCode: 400 });

      expect(
        mocks.eduVerificationQueries.findUserEduVerificationContext,
      ).not.toHaveBeenCalled();
    });

    it("rejects users who are already verified with 409", async () => {
      mocks.eduVerificationQueries.findUserEduVerificationContext.mockResolvedValue(
        {
          ...BRACU_CONTEXT,
          isVerified: true,
          eduMailAddress: "alice@g.bracu.ac.bd",
        },
      );

      await expect(
        service.requestVerification("user-1", "alice@g.bracu.ac.bd"),
      ).rejects.toMatchObject({ statusCode: 409 });
    });

    it("rejects when the user's university has no eduMailDomains configured", async () => {
      mocks.eduVerificationQueries.findUserEduVerificationContext.mockResolvedValue(
        {
          ...BRACU_CONTEXT,
          university: {
            ...BRACU_CONTEXT.university,
            eduMailDomains: [],
          },
        },
      );

      await expect(
        service.requestVerification("user-1", "alice@g.bracu.ac.bd"),
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it("explains when the entered edu email belongs to a different university", async () => {
      mocks.eduVerificationQueries.findUserEduVerificationContext.mockResolvedValue(
        BRACU_CONTEXT,
      );
      mocks.eduVerificationQueries.listActiveUniversitiesWithDomains.mockResolvedValue(
        [
          {
            universityId: "uni-nsu",
            name: "North South University",
            shortName: "NSU",
            eduMailDomains: ["northsouth.edu"],
          },
        ],
      );

      await expect(
        service.requestVerification("user-1", "alice@northsouth.edu"),
      ).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringContaining("North South University"),
      });
    });

    it("rejects non-institutional emails and lists accepted campus domains", async () => {
      mocks.eduVerificationQueries.findUserEduVerificationContext.mockResolvedValue(
        BRACU_CONTEXT,
      );

      await expect(
        service.requestVerification("user-1", "alice@gmail.com"),
      ).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringContaining("@bracu.ac.bd"),
      });
    });

    it("rejects with 409 when another account already owns the institutional email", async () => {
      mocks.eduVerificationQueries.findUserEduVerificationContext.mockResolvedValue(
        BRACU_CONTEXT,
      );
      mocks.eduVerificationQueries.findOtherUserByAnyEmail.mockResolvedValue([
        { userId: "user-other" },
      ]);

      await expect(
        service.requestVerification("user-1", "alice@g.bracu.ac.bd"),
      ).rejects.toMatchObject({ statusCode: 409 });
    });

    it("creates a hashed token and sends the verification email atomically", async () => {
      mocks.eduVerificationQueries.findUserEduVerificationContext.mockResolvedValue(
        BRACU_CONTEXT,
      );
      mocks.eduVerificationQueries.findOtherUserByAnyEmail.mockResolvedValue([]);
      mocks.authMailer.sendEduVerificationEmail.mockResolvedValue(undefined);
      mocks.eduVerificationQueries.createEduVerificationTokenWithEmail.mockImplementation(
        async (_input, sendEmail: () => Promise<void>) => {
          await sendEmail();
        },
      );

      const result = await service.requestVerification(
        "user-1",
        "Alice@G.BRACU.AC.BD",
      );

      expect(result.eduMailAddress).toBe("alice@g.bracu.ac.bd");
      expect(result.expiresAt).toBeInstanceOf(Date);
      const [tokenInput] =
        mocks.eduVerificationQueries.createEduVerificationTokenWithEmail.mock
          .calls[0];
      const [sentEmail, sentToken, context] =
        mocks.authMailer.sendEduVerificationEmail.mock.calls[0];

      expect(sentEmail).toBe("alice@g.bracu.ac.bd");
      expect(context).toEqual({
        username: "student.1",
        universityName: "BRAC University",
      });
      expect(tokenInput.userId).toBe("user-1");
      expect(tokenInput.eduMailAddress).toBe("alice@g.bracu.ac.bd");
      expect(tokenInput.tokenHash).toBe(
        createHash("sha256").update(sentToken).digest("hex"),
      );
    });

    it("propagates email delivery failures so the token transaction rolls back", async () => {
      mocks.eduVerificationQueries.findUserEduVerificationContext.mockResolvedValue(
        BRACU_CONTEXT,
      );
      mocks.eduVerificationQueries.findOtherUserByAnyEmail.mockResolvedValue([]);
      mocks.authMailer.sendEduVerificationEmail.mockRejectedValue(
        new Error("Resend unavailable"),
      );
      mocks.eduVerificationQueries.createEduVerificationTokenWithEmail.mockImplementation(
        async (_input, sendEmail: () => Promise<void>) => {
          await sendEmail();
        },
      );

      await expect(
        service.requestVerification("user-1", "alice@g.bracu.ac.bd"),
      ).rejects.toThrow("Resend unavailable");
    });
  });

  describe("inspectToken", () => {
    it("validates a token by SHA-256 hash without consuming it", async () => {
      const token = "edu-secret-token";
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const expiresAt = new Date(Date.now() + 20 * 60 * 1000);
      mocks.eduVerificationQueries.findValidEduVerificationToken.mockResolvedValue(
        [
          {
            eduEmailVerificationTokenId: "edu-tok-1",
            userId: "user-1",
            eduMailAddress: "alice@g.bracu.ac.bd",
            expiresAt,
            username: "student.1",
            isVerified: false,
            universityName: "BRAC University",
            universityIsActive: true,
            eduMailDomains: ["bracu.ac.bd"],
          },
        ],
      );

      await expect(service.inspectToken(token)).resolves.toEqual({
        valid: true,
        message:
          "Confirm linking this institutional email to verify your student affiliation.",
        expiresAt,
        username: "student.1",
        universityName: "BRAC University",
        eduMailAddress: "alice@g.bracu.ac.bd",
      });
      expect(
        mocks.eduVerificationQueries.findValidEduVerificationToken,
      ).toHaveBeenCalledWith(tokenHash);
      expect(
        mocks.eduVerificationQueries.confirmEduEmailWithToken,
      ).not.toHaveBeenCalled();
    });

    it("throws 400 when token is missing, invalid, or expired, and 409 if already verified", async () => {
      await expect(service.inspectToken("   ")).rejects.toMatchObject({
        statusCode: 400,
      });

      mocks.eduVerificationQueries.findValidEduVerificationToken.mockResolvedValue(
        [],
      );
      await expect(service.inspectToken("expired-token")).rejects.toMatchObject(
        { statusCode: 400 },
      );

      mocks.eduVerificationQueries.findValidEduVerificationToken.mockResolvedValue(
        [
          {
            eduEmailVerificationTokenId: "edu-tok-1",
            userId: "user-1",
            eduMailAddress: "alice@g.bracu.ac.bd",
            expiresAt: new Date(Date.now() + 20 * 60 * 1000),
            username: "student.1",
            isVerified: true,
            universityName: "BRAC University",
            universityIsActive: true,
            eduMailDomains: ["bracu.ac.bd"],
          },
        ],
      );
      await expect(service.inspectToken("valid-token")).rejects.toMatchObject({
        statusCode: 409,
      });
    });
  });

  describe("confirmToken", () => {
    it("atomically confirms institutional verification with a valid token", async () => {
      const token = "edu-confirm-token";
      const tokenHash = createHash("sha256").update(token).digest("hex");
      mocks.eduVerificationQueries.confirmEduEmailWithToken.mockResolvedValue({
        status: "verified",
        user: {
          userId: "user-1",
          username: "student.1",
          universityName: "BRAC University",
          eduMailAddress: "alice@g.bracu.ac.bd",
          isVerified: true,
        },
      });

      const result = await service.confirmToken(token);
      expect(result.user).toEqual({
        userId: "user-1",
        username: "student.1",
        universityName: "BRAC University",
        eduMailAddress: "alice@g.bracu.ac.bd",
        isVerified: true,
      });
      expect(
        mocks.eduVerificationQueries.confirmEduEmailWithToken,
      ).toHaveBeenCalledWith(tokenHash);
    });

    it("maps invalid, verified, mismatched, and taken outcomes to proper HTTP errors", async () => {
      mocks.eduVerificationQueries.confirmEduEmailWithToken.mockResolvedValue({
        status: "invalid_token",
      });
      await expect(service.confirmToken("bad")).rejects.toMatchObject({
        statusCode: 400,
      });

      mocks.eduVerificationQueries.confirmEduEmailWithToken.mockResolvedValue({
        status: "already_verified",
      });
      await expect(service.confirmToken("done")).rejects.toMatchObject({
        statusCode: 409,
      });

      mocks.eduVerificationQueries.confirmEduEmailWithToken.mockResolvedValue({
        status: "domain_mismatch",
      });
      await expect(service.confirmToken("changed")).rejects.toMatchObject({
        statusCode: 400,
      });

      mocks.eduVerificationQueries.confirmEduEmailWithToken.mockResolvedValue({
        status: "email_taken",
      });
      await expect(service.confirmToken("taken")).rejects.toMatchObject({
        statusCode: 409,
      });

      mocks.eduVerificationQueries.confirmEduEmailWithToken.mockRejectedValue({
        code: "23505",
      });
      await expect(service.confirmToken("raced")).rejects.toMatchObject({
        statusCode: 409,
      });
    });
  });
});
