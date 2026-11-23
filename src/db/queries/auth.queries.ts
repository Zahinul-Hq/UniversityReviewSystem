import {
  and,
  asc,
  eq,
  exists,
  gt,
  isNull,
  lte,
  notExists,
  or,
  sql,
} from "drizzle-orm";

import { db } from "../index.js";
import {
  departments,
  authRateLimitCounters,
  emailVerificationTokens,
  universityDepartments,
  universities,
  users,
} from "../schema.js";

export const authQueries = {
  listUniversityDepartments() {
    return db
      .select({
        universityDepartmentId: universityDepartments.universityDepartmentId,
        universityId: universities.universityId,
        departmentId: departments.departmentId,
        universityName: universities.name,
        universityShortName: universities.shortName,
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
      .where(eq(universityDepartments.isActive, true))
      .orderBy(asc(universities.name), asc(departments.name));
  },

  findExistingUser(emailAddress: string) {
    return db
      .select({ userId: users.userId })
      .from(users)
      .where(eq(users.emailAddress, emailAddress))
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
          or(hasExpiredToken, and(lte(users.createdAt, fallbackCutoff), hasNoToken)),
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

      const [takenUser] = await tx
        .select({ userId: users.userId })
        .from(users)
        .where(eq(users.username, input.username))
        .limit(1);

      if (takenUser) {
        return { status: "username_taken" as const };
      }

      const [completedUser] = await tx
        .update(users)
        .set({
          emailVerifiedAt: now,
          username: input.username,
          universityDepartmentId: input.universityDepartmentId,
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
      .where(
        and(
          eq(universityDepartments.universityDepartmentId, universityDepartmentId),
          eq(universityDepartments.isActive, true),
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

  findUserForLogin(identifier: string) {
    return db
      .select()
      .from(users)
      .where(
        or(
          eq(users.username, identifier),
          eq(users.emailAddress, identifier.toLowerCase()),
        ),
      )
      .limit(1);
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

  incrementAuthRateLimit(
    bucket: string,
    clientKeyHash: string,
    windowMs: number,
  ) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + windowMs);

    return db.transaction(async (tx) => {
      await tx
        .delete(authRateLimitCounters)
        .where(lte(authRateLimitCounters.expiresAt, now));

      const [counter] = await tx
        .insert(authRateLimitCounters)
        .values({
          bucket,
          clientKeyHash,
          hitCount: 1,
          expiresAt,
        })
        .onConflictDoUpdate({
          target: [
            authRateLimitCounters.bucket,
            authRateLimitCounters.clientKeyHash,
          ],
          set: {
            hitCount: sql`${authRateLimitCounters.hitCount} + 1`,
          },
        })
        .returning({
          hitCount: authRateLimitCounters.hitCount,
          expiresAt: authRateLimitCounters.expiresAt,
        });

      return counter;
    });
  },

  findUserById(userId: string) {
    return db
      .select({
        userId: users.userId,
        username: users.username,
        emailAddress: users.emailAddress,
        emailVerifiedAt: users.emailVerifiedAt,
        universityDepartmentId: users.universityDepartmentId,
        isVerified: users.isVerified,
        role: users.role,
      })
      .from(users)
      .where(eq(users.userId, userId))
      .limit(1);
  },

  setUserRole(userId: string, role: string) {
    return db
      .update(users)
      .set({ role })
      .where(eq(users.userId, userId));
  },
};
