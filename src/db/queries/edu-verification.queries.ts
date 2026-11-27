import { and, asc, eq, gt, isNotNull, lte, ne, or, sql } from "drizzle-orm";

import { db } from "../index.js";
import {
  departments,
  eduEmailVerificationTokens,
  universities,
  universityDepartments,
  users,
} from "../schema.js";
import {
  emailMatchesUniversityDomains,
  hasPlusAlias,
} from "../../modules/auth/edu-domain.js";

export const eduVerificationQueries = {
  deleteExpiredEduVerificationTokens(now: Date = new Date()) {
    return db
      .delete(eduEmailVerificationTokens)
      .where(lte(eduEmailVerificationTokens.expiresAt, now));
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

  async findUserEduVerificationContext(
    userId: string,
    now: Date = new Date(),
  ) {
    const [row] = await db
      .select({
        userId: users.userId,
        username: users.username,
        emailVerifiedAt: users.emailVerifiedAt,
        eduMailAddress: users.eduMailAddress,
        isVerified: users.isVerified,
        universityDepartmentId: users.universityDepartmentId,
        universityId: universities.universityId,
        universityName: universities.name,
        universityShortName: universities.shortName,
        universityIsActive: universities.isActive,
        eduMailDomains: universities.eduMailDomains,
        departmentName: departments.name,
      })
      .from(users)
      .leftJoin(
        universityDepartments,
        eq(
          users.universityDepartmentId,
          universityDepartments.universityDepartmentId,
        ),
      )
      .leftJoin(
        universities,
        eq(universityDepartments.universityId, universities.universityId),
      )
      .leftJoin(
        departments,
        eq(universityDepartments.departmentId, departments.departmentId),
      )
      .where(eq(users.userId, userId))
      .limit(1);

    if (!row) {
      return null;
    }

    const [pending] = await db
      .select({
        eduMailAddress: eduEmailVerificationTokens.eduMailAddress,
        expiresAt: eduEmailVerificationTokens.expiresAt,
      })
      .from(eduEmailVerificationTokens)
      .where(
        and(
          eq(eduEmailVerificationTokens.userId, userId),
          gt(eduEmailVerificationTokens.expiresAt, now),
        ),
      )
      .limit(1);

    return {
      userId: row.userId,
      username: row.username,
      emailVerifiedAt: row.emailVerifiedAt,
      eduMailAddress: row.eduMailAddress,
      isVerified: row.isVerified,
      universityDepartmentId: row.universityDepartmentId,
      university: row.universityId
        ? {
            universityId: row.universityId,
            name: row.universityName ?? "",
            shortName: row.universityShortName ?? "",
            isActive: Boolean(row.universityIsActive),
            eduMailDomains: row.eduMailDomains ?? [],
          }
        : null,
      departmentName: row.departmentName,
      pendingVerification: pending ?? null,
    };
  },

  findOtherUserByAnyEmail(emailAddress: string, excludeUserId: string) {
    return db
      .select({ userId: users.userId })
      .from(users)
      .where(
        and(
          ne(users.userId, excludeUserId),
          or(
            eq(users.emailAddress, emailAddress),
            eq(users.eduMailAddress, emailAddress),
          ),
        ),
      )
      .limit(1);
  },

  createEduVerificationTokenWithEmail(
    input: {
      userId: string;
      eduMailAddress: string;
      tokenHash: string;
      expiresAt: Date;
    },
    sendEmail: () => Promise<void>,
  ) {
    return db.transaction(async (tx) => {
      await tx
        .delete(eduEmailVerificationTokens)
        .where(eq(eduEmailVerificationTokens.userId, input.userId));

      await tx.insert(eduEmailVerificationTokens).values({
        userId: input.userId,
        eduMailAddress: input.eduMailAddress,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      });

      // Keep token creation and email delivery atomic: any delivery error rolls
      // back both the delete of a prior token and the insert of the new token.
      await sendEmail();
    });
  },

  findValidEduVerificationToken(tokenHash: string, now: Date = new Date()) {
    return db
      .select({
        eduEmailVerificationTokenId:
          eduEmailVerificationTokens.eduEmailVerificationTokenId,
        userId: eduEmailVerificationTokens.userId,
        eduMailAddress: eduEmailVerificationTokens.eduMailAddress,
        expiresAt: eduEmailVerificationTokens.expiresAt,
        username: users.username,
        isVerified: users.isVerified,
        universityName: universities.name,
        universityIsActive: universities.isActive,
        eduMailDomains: universities.eduMailDomains,
      })
      .from(eduEmailVerificationTokens)
      .innerJoin(users, eq(eduEmailVerificationTokens.userId, users.userId))
      .innerJoin(
        universityDepartments,
        eq(
          users.universityDepartmentId,
          universityDepartments.universityDepartmentId,
        ),
      )
      .innerJoin(
        universities,
        eq(universityDepartments.universityId, universities.universityId),
      )
      .where(
        and(
          eq(eduEmailVerificationTokens.tokenHash, tokenHash),
          gt(eduEmailVerificationTokens.expiresAt, now),
          isNotNull(users.emailVerifiedAt),
        ),
      )
      .limit(1);
  },

  confirmEduEmailWithToken(tokenHash: string, now: Date = new Date()) {
    return db.transaction(async (tx) => {
      const [token] = await tx
        .select()
        .from(eduEmailVerificationTokens)
        .where(eq(eduEmailVerificationTokens.tokenHash, tokenHash))
        .limit(1)
        .for("update");

      if (!token) {
        return { status: "invalid_token" as const };
      }

      if (token.expiresAt <= now) {
        await tx
          .delete(eduEmailVerificationTokens)
          .where(
            eq(
              eduEmailVerificationTokens.eduEmailVerificationTokenId,
              token.eduEmailVerificationTokenId,
            ),
          );
        return { status: "invalid_token" as const };
      }

      const [userRow] = await tx
        .select({
          userId: users.userId,
          username: users.username,
          emailVerifiedAt: users.emailVerifiedAt,
          isVerified: users.isVerified,
          universityName: universities.name,
          universityIsActive: universities.isActive,
          eduMailDomains: universities.eduMailDomains,
        })
        .from(users)
        .innerJoin(
          universityDepartments,
          eq(
            users.universityDepartmentId,
            universityDepartments.universityDepartmentId,
          ),
        )
        .innerJoin(
          universities,
          eq(universityDepartments.universityId, universities.universityId),
        )
        .where(
          and(eq(users.userId, token.userId), isNotNull(users.emailVerifiedAt)),
        )
        .limit(1)
        .for("update");

      if (!userRow) {
        await tx
          .delete(eduEmailVerificationTokens)
          .where(eq(eduEmailVerificationTokens.userId, token.userId));
        return { status: "invalid_token" as const };
      }

      if (userRow.isVerified) {
        await tx
          .delete(eduEmailVerificationTokens)
          .where(eq(eduEmailVerificationTokens.userId, token.userId));
        return { status: "already_verified" as const };
      }

      if (
        !userRow.universityIsActive ||
        hasPlusAlias(token.eduMailAddress) ||
        !emailMatchesUniversityDomains(
          token.eduMailAddress,
          userRow.eduMailDomains,
        )
      ) {
        await tx
          .delete(eduEmailVerificationTokens)
          .where(
            eq(
              eduEmailVerificationTokens.eduEmailVerificationTokenId,
              token.eduEmailVerificationTokenId,
            ),
          );
        return { status: "domain_mismatch" as const };
      }

      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${token.eduMailAddress}))`,
      );

      const [conflictingOwner] = await tx
        .select({ userId: users.userId })
        .from(users)
        .where(
          and(
            ne(users.userId, token.userId),
            or(
              eq(users.emailAddress, token.eduMailAddress),
              eq(users.eduMailAddress, token.eduMailAddress),
            ),
          ),
        )
        .limit(1);

      if (conflictingOwner) {
        await tx
          .delete(eduEmailVerificationTokens)
          .where(
            eq(
              eduEmailVerificationTokens.eduEmailVerificationTokenId,
              token.eduEmailVerificationTokenId,
            ),
          );
        return { status: "email_taken" as const };
      }

      const [updatedUser] = await tx
        .update(users)
        .set({
          eduMailAddress: token.eduMailAddress,
          isVerified: true,
        })
        .where(and(eq(users.userId, token.userId), eq(users.isVerified, false)))
        .returning({
          userId: users.userId,
          username: users.username,
          eduMailAddress: users.eduMailAddress,
          isVerified: users.isVerified,
        });

      await tx
        .delete(eduEmailVerificationTokens)
        .where(
          or(
            eq(eduEmailVerificationTokens.userId, token.userId),
            eq(
              eduEmailVerificationTokens.eduMailAddress,
              token.eduMailAddress,
            ),
          ),
        );

      if (!updatedUser) {
        return { status: "already_verified" as const };
      }

      return {
        status: "verified" as const,
        user: {
          userId: updatedUser.userId,
          username: updatedUser.username ?? "",
          universityName: userRow.universityName,
          eduMailAddress: updatedUser.eduMailAddress ?? token.eduMailAddress,
          isVerified: updatedUser.isVerified,
        },
      };
    });
  },
};
