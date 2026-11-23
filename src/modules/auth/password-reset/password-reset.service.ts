import argon2 from "argon2";
import { createHash, randomBytes } from "node:crypto";

import { BadRequestError } from "../../../api/errors.js";
import { passwordResetQueries } from "../../../db/queries/password-reset.queries.js";
import { authMailer } from "../auth.mailer.js";
import {
  normalizeAndValidateEmail,
  validatePasswordWithConfirmation,
} from "../auth.validation.js";
import type { ResetPasswordInput } from "./password-reset.types.js";

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

export class PasswordResetService {
  async requestPasswordReset(emailAddress: string) {
    const normalizedEmail = normalizeAndValidateEmail(emailAddress);

    authMailer.assertConfigured();
    await passwordResetQueries.deleteExpiredPasswordResetTokens();

    const [user] =
      await passwordResetQueries.findVerifiedUserByEmail(normalizedEmail);

    if (user) {
      const token = randomBytes(32).toString("base64url");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

      await passwordResetQueries.createPasswordResetTokenWithEmail(
        {
          userId: user.userId,
          tokenHash,
          expiresAt,
        },
        () => authMailer.sendPasswordResetEmail(user.emailAddress, token),
      );
    }

    return {
      message:
        "If an account exists for that email address, a password reset link has been sent.",
    };
  }

  async verifyResetToken(
    token: string,
  ): Promise<{ message: string; valid: true; expiresAt: Date }> {
    const trimmedToken = token.trim();
    if (!trimmedToken) {
      throw new BadRequestError("Password reset token is required");
    }

    await passwordResetQueries.deleteExpiredPasswordResetTokens();

    const tokenHash = createHash("sha256").update(trimmedToken).digest("hex");
    const [validToken] =
      await passwordResetQueries.findValidPasswordResetToken(tokenHash);

    if (!validToken) {
      throw new BadRequestError("Password reset link is invalid or expired");
    }

    return {
      message:
        "Password reset link is valid. Choose a new password to continue.",
      valid: true,
      expiresAt: validToken.expiresAt,
    };
  }

  async resetPassword(input: ResetPasswordInput) {
    const token = input.token.trim();
    const password = input.password;
    const confirmPassword = input.confirmPassword;

    if (!token) {
      throw new BadRequestError("Password reset token is required");
    }

    if (!password || !confirmPassword) {
      throw new BadRequestError(
        "Password and password confirmation are required",
      );
    }

    validatePasswordWithConfirmation(password, confirmPassword);

    await passwordResetQueries.deleteExpiredPasswordResetTokens();

    const hashedPassword = await argon2.hash(password);
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const result = await passwordResetQueries.resetPasswordWithToken({
      tokenHash,
      hashedPassword,
    });

    if (result.status === "invalid_token") {
      throw new BadRequestError("Password reset link is invalid or expired");
    }

    return {
      message:
        "Your password has been reset. Sign in with your new password.",
    };
  }
}

export const passwordResetService = new PasswordResetService();
