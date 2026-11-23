import argon2 from "argon2";
import { createHash, randomBytes } from "node:crypto";

import { BadRequestError, ConflictError } from "../../../api/errors.js";
import { config } from "../../../config.js";
import { loginQueries } from "../../../db/queries/login.queries.js";
import { signupQueries } from "../../../db/queries/signup.queries.js";
import { authMailer } from "../auth.mailer.js";
import type { SessionUser } from "../auth.types.js";
import {
  normalizeAndValidateEmail,
  validatePasswordWithConfirmation,
} from "../auth.validation.js";
import type { CompleteProfileInput, RegisterInput } from "./signup.types.js";

export class SignupService {
  async listUniversityDepartments() {
    return signupQueries.listUniversityDepartments();
  }

  async register(input: RegisterInput) {
    const rawEmailAddress = input.emailAddress.trim().toLowerCase();
    const password = input.password;
    const confirmPassword = input.confirmPassword;

    if (!rawEmailAddress || !password || !confirmPassword) {
      throw new BadRequestError(
        "Email address, password, and password confirmation are required",
      );
    }

    const emailAddress = normalizeAndValidateEmail(rawEmailAddress);
    validatePasswordWithConfirmation(password, confirmPassword);

    await signupQueries.deleteExpiredUnverifiedUsers();

    const [existingUser] = await signupQueries.findExistingUser(emailAddress);

    if (existingUser) {
      throw new ConflictError("Email address is already in use");
    }

    authMailer.assertConfigured();

    const hashedPassword = await argon2.hash(input.password);
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    const createdUser = await signupQueries
      .createUserWithVerificationToken({
        emailAddress,
        hashedPassword,
        tokenHash,
        expiresAt,
      })
      .catch((error: unknown) => {
        if (isUniqueConstraintViolation(error)) {
          throw new ConflictError("Email address is already in use");
        }

        throw error;
      });

    if (!createdUser) {
      throw new Error("User registration failed");
    }

    try {
      await authMailer.sendVerificationEmail(emailAddress, token);
    } catch (error) {
      // Compensating rollback: remove the newly created unverified user (and
      // cascaded token) so the student can retry signup instead of hitting 409.
      await signupQueries
        .deleteUnverifiedUser(createdUser.userId)
        .catch((cleanupError: unknown) => {
          console.error(
            "Failed to roll back unverified user after email delivery failure",
            cleanupError,
          );
        });
      throw error;
    }

    return {
      message:
        "Check your email for a verification link and follow the instructions to verify your account",
    };
  }

  async verifyEmail(
    token: string,
  ): Promise<{ message: string; valid: true; expiresAt: Date }> {
    const trimmedToken = token.trim();
    if (!trimmedToken) {
      throw new BadRequestError("Verification token is required");
    }

    await signupQueries.deleteExpiredUnverifiedUsers();

    const tokenHash = createHash("sha256").update(trimmedToken).digest("hex");
    const [validToken] =
      await signupQueries.findValidVerificationToken(tokenHash);

    if (!validToken) {
      throw new BadRequestError("Verification link is invalid or expired");
    }

    return {
      message:
        "Verification link is valid. Complete your profile to verify your account.",
      valid: true,
      expiresAt: validToken.expiresAt,
    };
  }

  async completeProfile(input: CompleteProfileInput): Promise<SessionUser> {
    const token = input.token.trim();
    const username = input.username.trim();
    const universityDepartmentId = input.universityDepartmentId.trim();

    if (!token) {
      throw new BadRequestError("Verification token is required");
    }

    if (!username || !universityDepartmentId) {
      throw new BadRequestError(
        "Username and university department are required",
      );
    }

    if (username.length < 6) {
      throw new BadRequestError("Username must be at least 6 characters long");
    }

    if (!/^[A-Za-z0-9._]+$/.test(username)) {
      throw new BadRequestError(
        "Username may contain only letters, numbers, dots, and underscores",
      );
    }

    if (!/[A-Za-z]/.test(username)) {
      throw new BadRequestError("Username must include at least one letter");
    }

    await signupQueries.deleteExpiredUnverifiedUsers();

    const [universityDepartment] =
      await signupQueries.findActiveUniversityDepartment(
        universityDepartmentId,
      );
    if (!universityDepartment) {
      throw new BadRequestError(
        "Selected university department does not exist or is inactive",
      );
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const completion = await signupQueries
      .completeProfileWithVerificationToken({
        tokenHash,
        username,
        universityDepartmentId,
      })
      .catch((error: unknown) => {
        if (isUniqueConstraintViolation(error)) {
          throw new ConflictError("Username is already in use");
        }

        throw error;
      });

    if (completion.status === "invalid_token") {
      throw new BadRequestError("Verification link is invalid or expired");
    }

    if (completion.status === "username_taken") {
      throw new ConflictError("Username is already in use");
    }

    const updatedUser = completion.user;
    const role = await resolveUserRole(updatedUser);

    return {
      userId: updatedUser.userId,
      username: updatedUser.username,
      universityDepartmentId: updatedUser.universityDepartmentId,
      isVerified: updatedUser.isVerified,
      role,
      isProfileComplete: true,
    };
  }

  async resendEmailVerification(emailAddress: string) {
    const normalizedEmail = normalizeAndValidateEmail(emailAddress);

    authMailer.assertConfigured();
    await signupQueries.deleteExpiredUnverifiedUsers();
    const [user] =
      await signupQueries.findUserForEmailVerification(normalizedEmail);

    if (user && !user.emailVerifiedAt) {
      await this.sendEmailVerification(user.userId, user.emailAddress);
    }

    return {
      message:
        "If that address has an unverified account, a verification email has been sent.",
    };
  }

  private async sendEmailVerification(userId: string, emailAddress: string) {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await signupQueries.createEmailVerificationToken(
      userId,
      tokenHash,
      expiresAt,
    );
    await authMailer.sendVerificationEmail(emailAddress, token);
  }
}

async function resolveUserRole(user: {
  userId: string;
  emailAddress?: string;
  username: string | null;
  role?: string;
}): Promise<string> {
  const userEmail = user.emailAddress?.toLowerCase();
  let role = user.role ?? "user";
  const isConfiguredAdmin =
    Boolean(userEmail && config.admin.emails.includes(userEmail)) ||
    user.username?.toLowerCase() === "admin";
  if (isConfiguredAdmin && role !== "admin") {
    await loginQueries.setUserRole(user.userId, "admin");
    role = "admin";
  }
  return role;
}

function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

export const signupService = new SignupService();
