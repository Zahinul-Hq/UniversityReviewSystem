import {
  and,
  asc,
  eq,
  exists,
  gt,
  isNull,
  lte,
  ne,
  notExists,
  or,
  sql,
} from "drizzle-orm";

import { db } from "../index.js";
import {
  departments,
  emailVerificationTokens,
  universities,
  universityDepartments,
  users,
} from "../schema.js";
import {
  hasPlusAlias,
  matchUniversityByEmail,
} from "../../modules/auth/edu-domain.js";

export const signupQueries = {
  listUniversityDepartments() {
    return db
      .select({
        universityDepartmentId: universityDepartments.universityDepartmentId,
        universityId: universities.universityId,
        departmentId: departments.departmentId,
        universityName: universities.name,
        universityShortName: universities.shortName,
        eduMailDomains: universities.eduMailDomains,
        departmentName: departments.name,
        departmentAbbreviation: departments.abbreviation,
      })
      .from(universityDepartments)
      .innerJoin(
        universities,
        eq(universityDepartments.universityId, universities.universityId),
      )
      .innerJoin(
        departments,
        eq(universityDepartments.departmentId, departments.departmentId),
      )
      .where(
        and(
          eq(universityDepartments.isActive, true),
          eq(universities.isActive, true),
          eq(departments.isActive, true),
        ),
      )
      .orderBy(asc(universities.name), asc(departments.name));
  },

  listActiveUniversitiesWithDomains() {
    return db
      .select({
        universityId: universities.universityId,
        name: universities.name,
        shortName: universities.shortName,
        eduMailDomains: universities.eduMailDomains,
      })
      .from(universities)
      .where(eq(universities.isActive, true))
      .orderBy(asc(universities.name));
  },

  findExistingUser(emailAddress: string) {
    return db
      .select({ userId: users.userId })
      .from(users)
      .where(
        or(
          eq(users.emailAddress, emailAddress),
          eq(users.eduMailAddress, emailAddress),
        ),
      )
      .limit(1);
  },

  deleteExpiredUnverifiedUsers(now: Date = new Date()) {
    const fallbackCutoff = new Date(now.getTime() - 30 * 60 * 1000);

    const hasExpiredToken = exists(
      db
        .select({ one: sql`1` })
        .from(emailVerificationTokens)
        .where(
          and(
            eq(emailVerificationTokens.userId, users.userId),
            lte(emailVerificationTokens.expiresAt, now),
          ),
        ),
    );

    const hasNoToken = notExists(
      db
        .select({ one: sql`1` })
        .from(emailVerificationTokens)
        .where(eq(emailVerificationTokens.userId, users.userId)),
    );

    const hasNoActiveToken = notExists(
      db
        .select({ one: sql`1` })
        .from(emailVerificationTokens)
        .where(
          and(
            eq(emailVerificationTokens.userId, users.userId),
            gt(emailVerificationTokens.expiresAt, now),
          ),
        ),
    );

    return db
      .delete(users)
      .where(
        and(
          isNull(users.emailVerifiedAt),
          or(
            hasExpiredToken,
            and(lte(users.createdAt, fallbackCutoff), hasNoToken),
          ),
          hasNoActiveToken,
        ),
      );
  },

  findValidVerificationToken(tokenHash: string, now: Date = new Date()) {
    return db
      .select({
        emailVerificationTokenId:
          emailVerificationTokens.emailVerificationTokenId,
        userId: emailVerificationTokens.userId,
        emailAddress: users.emailAddress,
        expiresAt: emailVerificationTokens.expiresAt,
      })
      .from(emailVerificationTokens)
      .innerJoin(users, eq(emailVerificationTokens.userId, users.userId))
      .where(
        and(
          eq(emailVerificationTokens.tokenHash, tokenHash),
          gt(emailVerificationTokens.expiresAt, now),
          isNull(users.emailVerifiedAt),
        ),
      )
      .limit(1);
  },

  completeProfileWithVerificationToken(
    input: {
      tokenHash: string;
      username: string;
      universityDepartmentId: string;
    },
    now: Date = new Date(),
  ) {
    return db.transaction(async (tx) => {
      const [token] = await tx
        .select()
        .from(emailVerificationTokens)
        .where(eq(emailVerificationTokens.tokenHash, input.tokenHash))
        .limit(1)
        .for("update");

      if (!token) {
        return { status: "invalid_token" as const };
      }

      if (token.expiresAt <= now) {
        await tx
          .delete(users)
          .where(
            and(eq(users.userId, token.userId), isNull(users.emailVerifiedAt)),
          );
        return { status: "invalid_token" as const };
      }

      const [pendingUser] = await tx
        .select({
          userId: users.userId,
          emailAddress: users.emailAddress,
        })
        .from(users)
        .where(
          and(
            eq(users.userId, token.userId),
            isNull(users.emailVerifiedAt),
            isNull(users.username),
            isNull(users.universityDepartmentId),
          ),
        )
        .limit(1)
        .for("update");

      if (!pendingUser) {
        await tx
          .delete(emailVerificationTokens)
          .where(eq(emailVerificationTokens.userId, token.userId));
        return { status: "invalid_token" as const };
      }

      const [takenUser] = await tx
        .select({ userId: users.userId })
        .from(users)
        .where(eq(users.username, input.username))
        .limit(1);

      if (takenUser) {
        return { status: "username_taken" as const };
      }

      const [selectedDepartment] = await tx
        .select({
          universityDepartmentId: universityDepartments.universityDepartmentId,
          universityId: universities.universityId,
        })
        .from(universityDepartments)
        .innerJoin(
          universities,
          eq(universityDepartments.universityId, universities.universityId),
        )
        .innerJoin(
          departments,
          eq(universityDepartments.departmentId, departments.departmentId),
        )
        .where(
          and(
            eq(
              universityDepartments.universityDepartmentId,
              input.universityDepartmentId,
            ),
            eq(universityDepartments.isActive, true),
            eq(universities.isActive, true),
            eq(departments.isActive, true),
          ),
        )
        .limit(1);

      if (!selectedDepartment) {
        return { status: "invalid_department" as const };
      }

      const activeUniversities = await tx
        .select({
          universityId: universities.universityId,
          name: universities.name,
          shortName: universities.shortName,
          eduMailDomains: universities.eduMailDomains,
        })
        .from(universities)
        .where(eq(universities.isActive, true));

      const matchedUniversity = matchUniversityByEmail(
        pendingUser.emailAddress,
        activeUniversities,
      );

      let autoVerifyEduMail: string | null = null;
      if (matchedUniversity) {
        if (matchedUniversity.universityId !== selectedDepartment.universityId) {
          return {
            status: "university_mismatch" as const,
            expectedUniversityName: matchedUniversity.universityName,
          };
        }

        if (hasPlusAlias(pendingUser.emailAddress)) {
          return { status: "institutional_alias_not_allowed" as const };
        }

        // Prevent a concurrent on-demand verification from claiming the same email.
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtext(${pendingUser.emailAddress}))`,
        );

        const [conflictingOwner] = await tx
          .select({ userId: users.userId })
          .from(users)
          .where(
            and(
              ne(users.userId, pendingUser.userId),
              or(
                eq(users.emailAddress, pendingUser.emailAddress),
                eq(users.eduMailAddress, pendingUser.emailAddress),
              ),
            ),
          )
          .limit(1);

        if (conflictingOwner) {
          return { status: "edu_email_taken" as const };
        }

        autoVerifyEduMail = pendingUser.emailAddress;
      }

      const [completedUser] = await tx
        .update(users)
        .set({
          emailVerifiedAt: now,
          username: input.username,
          universityDepartmentId: input.universityDepartmentId,
          ...(autoVerifyEduMail
            ? {
                eduMailAddress: autoVerifyEduMail,
                isVerified: true,
              }
            : {}),
        })
        .where(
          and(
            eq(users.userId, token.userId),
            isNull(users.emailVerifiedAt),
            isNull(users.username),
            isNull(users.universityDepartmentId),
          ),
        )
        .returning({
          userId: users.userId,
          username: users.username,
          emailAddress: users.emailAddress,
          universityDepartmentId: users.universityDepartmentId,
          isVerified: users.isVerified,
          role: users.role,
        });

      await tx
        .delete(emailVerificationTokens)
        .where(eq(emailVerificationTokens.userId, token.userId));

      if (!completedUser) {
        return { status: "invalid_token" as const };
      }

      return { status: "completed" as const, user: completedUser };
    });
  },

  findActiveUniversityDepartment(universityDepartmentId: string) {
    return db
      .select({
        universityDepartmentId: universityDepartments.universityDepartmentId,
      })
      .from(universityDepartments)
      .innerJoin(
        universities,
        eq(universityDepartments.universityId, universities.universityId),
      )
      .innerJoin(
        departments,
        eq(universityDepartments.departmentId, departments.departmentId),
      )
      .where(
        and(
          eq(
            universityDepartments.universityDepartmentId,
            universityDepartmentId,
          ),
          eq(universityDepartments.isActive, true),
          eq(universities.isActive, true),
          eq(departments.isActive, true),
        ),
      )
      .limit(1);
  },

  createUserWithVerificationToken(input: {
    emailAddress: string;
    hashedPassword: string;
    tokenHash: string;
    expiresAt: Date;
  }) {
    return db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${input.emailAddress}))`,
      );

      const [existingUser] = await tx
        .select({ userId: users.userId })
        .from(users)
        .where(
          or(
            eq(users.emailAddress, input.emailAddress),
            eq(users.eduMailAddress, input.emailAddress),
          ),
        )
        .limit(1);

      if (existingUser) {
        throw Object.assign(new Error("Email address is already in use"), {
          code: "23505",
        });
      }

      const [createdUser] = await tx
        .insert(users)
        .values({
          emailAddress: input.emailAddress,
          hashedPassword: input.hashedPassword,
          isVerified: false,
        })
        .returning({
          userId: users.userId,
          username: users.username,
          universityDepartmentId: users.universityDepartmentId,
          isVerified: users.isVerified,
          role: users.role,
        });

      if (!createdUser) {
        return null;
      }

      await tx.insert(emailVerificationTokens).values({
        userId: createdUser.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      });

      return createdUser;
    });
  },

  deleteUnverifiedUser(userId: string) {
    return db
      .delete(users)
      .where(and(eq(users.userId, userId), isNull(users.emailVerifiedAt)));
  },

  findUserForEmailVerification(emailAddress: string) {
    return db
      .select({
        userId: users.userId,
        emailAddress: users.emailAddress,
        emailVerifiedAt: users.emailVerifiedAt,
      })
      .from(users)
      .where(eq(users.emailAddress, emailAddress))
      .limit(1);
  },

  createEmailVerificationToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ) {
    return db.transaction(async (tx) => {
      await tx
        .delete(emailVerificationTokens)
        .where(eq(emailVerificationTokens.userId, userId));

      return tx.insert(emailVerificationTokens).values({
        userId,
        tokenHash,
        expiresAt,
      });
    });
  },

  createEmailVerificationTokenWithEmail(
    input: {
      userId: string;
      tokenHash: string;
      expiresAt: Date;
    },
    sendEmail: () => Promise<void>,
  ) {
    return db.transaction(async (tx) => {
      await tx
        .delete(emailVerificationTokens)
        .where(eq(emailVerificationTokens.userId, input.userId));

      await tx.insert(emailVerificationTokens).values({
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      });

      // Keep token rotation and delivery atomic so a Resend outage does not
      // revoke the student's previous unexpired verification link.
      await sendEmail();
    });
  },
};
