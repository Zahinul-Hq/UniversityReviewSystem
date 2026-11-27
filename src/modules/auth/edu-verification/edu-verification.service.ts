import { createHash, randomBytes } from "node:crypto";

import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../../api/errors.js";
import { eduVerificationQueries } from "../../../db/queries/edu-verification.queries.js";
import { authMailer } from "../auth.mailer.js";
import { normalizeAndValidateEmail } from "../auth.validation.js";
import {
  assertNoInstitutionalPlusAlias,
  emailMatchesUniversityDomains,
  formatAcceptedDomains,
  hasPlusAlias,
  matchUniversityByEmail,
} from "../edu-domain.js";
import type {
  ConfirmEduVerificationResult,
  EduVerificationStatus,
  InspectEduVerificationResult,
  RequestEduVerificationResult,
} from "./edu-verification.types.js";

const EDU_VERIFICATION_TOKEN_TTL_MS = 30 * 60 * 1000;

export class EduVerificationService {
  async getStatus(userId: string): Promise<EduVerificationStatus> {
    await eduVerificationQueries.deleteExpiredEduVerificationTokens();

    const context =
      await eduVerificationQueries.findUserEduVerificationContext(userId);
    if (!context) {
      throw new NotFoundError("User not found");
    }

    return {
      isVerified: context.isVerified,
      eduMailAddress: context.eduMailAddress,
      university: context.university
        ? {
            universityId: context.university.universityId,
            name: context.university.name,
            shortName: context.university.shortName,
            eduMailDomains: context.university.eduMailDomains,
          }
        : null,
      departmentName: context.departmentName,
      pendingVerification: context.isVerified
        ? null
        : context.pendingVerification,
    };
  }

  async requestVerification(
    userId: string,
    rawEduMailAddress: string,
  ): Promise<RequestEduVerificationResult> {
    const eduMailAddress = normalizeAndValidateEmail(rawEduMailAddress);
    assertNoInstitutionalPlusAlias(eduMailAddress);

    await eduVerificationQueries.deleteExpiredEduVerificationTokens();

    const context =
      await eduVerificationQueries.findUserEduVerificationContext(userId);
    if (!context) {
      throw new NotFoundError("User not found");
    }

    if (!context.emailVerifiedAt || !context.universityDepartmentId || !context.username) {
      throw new ForbiddenError(
        "Complete your account verification and profile before verifying an institutional email",
      );
    }

    if (context.isVerified) {
      throw new ConflictError("Your university affiliation is already verified");
    }

    if (!context.university || !context.university.isActive) {
      throw new BadRequestError(
        "Your university affiliation is not currently active",
      );
    }

    if (context.university.eduMailDomains.length === 0) {
      throw new BadRequestError(
        `Automatic email verification is not available for ${context.university.name} yet. Please contact an administrator.`,
      );
    }

    const matchedOwnDomain = emailMatchesUniversityDomains(
      eduMailAddress,
      context.university.eduMailDomains,
    );
    if (!matchedOwnDomain) {
      const acceptedDomainsText = formatAcceptedDomains(
        context.university.eduMailDomains,
      );
      const activeUniversities =
        await eduVerificationQueries.listActiveUniversitiesWithDomains();
      const otherUniversity = matchUniversityByEmail(
        eduMailAddress,
        activeUniversities,
      );

      if (
        otherUniversity &&
        otherUniversity.universityId !== context.university.universityId
      ) {
        throw new BadRequestError(
          `This email belongs to ${otherUniversity.universityName}, but your profile is set to ${context.university.name}. Use a ${context.university.name} email (${acceptedDomainsText}).`,
        );
      }

      throw new BadRequestError(
        `This email does not match ${context.university.name}. Use an institutional email ending in ${acceptedDomainsText} (subdomains are accepted).`,
      );
    }

    const [existingOwner] =
      await eduVerificationQueries.findOtherUserByAnyEmail(
        eduMailAddress,
        userId,
      );
    if (existingOwner) {
      throw new ConflictError(
        "This institutional email address is already linked to another account",
      );
    }

    authMailer.assertConfigured();

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + EDU_VERIFICATION_TOKEN_TTL_MS);

    await eduVerificationQueries.createEduVerificationTokenWithEmail(
      {
        userId,
        eduMailAddress,
        tokenHash,
        expiresAt,
      },
      () =>
        authMailer.sendEduVerificationEmail(eduMailAddress, token, {
          username: context.username!,
          universityName: context.university!.name,
        }),
    );

    return {
      message:
        "Check your institutional inbox for a verification link. It expires in 30 minutes.",
      eduMailAddress,
      expiresAt,
    };
  }

  async inspectToken(token: string): Promise<InspectEduVerificationResult> {
    const trimmedToken = token.trim();
    if (!trimmedToken) {
      throw new BadRequestError("Verification token is required");
    }

    await eduVerificationQueries.deleteExpiredEduVerificationTokens();

    const tokenHash = createHash("sha256").update(trimmedToken).digest("hex");
    const [validToken] =
      await eduVerificationQueries.findValidEduVerificationToken(tokenHash);

    if (!validToken) {
      throw new BadRequestError(
        "Institutional verification link is invalid or expired",
      );
    }

    if (validToken.isVerified) {
      throw new ConflictError("This account is already verified");
    }

    if (
      !validToken.universityIsActive ||
      hasPlusAlias(validToken.eduMailAddress) ||
      !emailMatchesUniversityDomains(
        validToken.eduMailAddress,
        validToken.eduMailDomains,
      )
    ) {
      throw new BadRequestError(
        "This institutional email no longer matches the university on your account",
      );
    }

    return {
      valid: true,
      message:
        "Confirm linking this institutional email to verify your student affiliation.",
      expiresAt: validToken.expiresAt,
      username: validToken.username ?? "",
      universityName: validToken.universityName,
      eduMailAddress: validToken.eduMailAddress,
    };
  }

  async confirmToken(token: string): Promise<ConfirmEduVerificationResult> {
    const trimmedToken = token.trim();
    if (!trimmedToken) {
      throw new BadRequestError("Verification token is required");
    }

    await eduVerificationQueries.deleteExpiredEduVerificationTokens();

    const tokenHash = createHash("sha256").update(trimmedToken).digest("hex");
    const outcome = await eduVerificationQueries
      .confirmEduEmailWithToken(tokenHash)
      .catch((error: unknown) => {
        if (isUniqueConstraintViolation(error)) {
          throw new ConflictError(
            "This institutional email address is already linked to another account",
          );
        }
        throw error;
      });

    switch (outcome.status) {
      case "invalid_token":
        throw new BadRequestError(
          "Institutional verification link is invalid or expired",
        );
      case "already_verified":
        throw new ConflictError("This account is already verified");
      case "domain_mismatch":
        throw new BadRequestError(
          "This institutional email no longer matches the university on your account",
        );
      case "email_taken":
        throw new ConflictError(
          "This institutional email address is already linked to another account",
        );
      case "verified":
        return {
          message:
            "Your institutional email is verified. You can now submit official campus ratings and your votes count double.",
          user: {
            userId: outcome.user.userId,
            username: outcome.user.username,
            universityName: outcome.user.universityName,
            eduMailAddress: outcome.user.eduMailAddress,
            isVerified: true,
          },
        };
    }
  }
}

function isUniqueConstraintViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

export const eduVerificationService = new EduVerificationService();
