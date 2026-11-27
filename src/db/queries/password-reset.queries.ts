import { and, eq, gt, isNotNull, lte, or, sql } from "drizzle-orm";

import { db } from "../index.js";
import { passwordResetTokens, users, webSessions } from "../schema.js";

export const passwordResetQueries = {
  deleteExpiredPasswordResetTokens(now: Date = new Date()) {
    return db
      .delete(passwordResetTokens)
      .where(lte(passwordResetTokens.expiresAt, now));
  },

  findVerifiedUserByEmail(emailAddress: string) {
    return db
      .select({
        userId: users.userId,
        emailAddress: users.emailAddress,
        eduMailAddress: users.eduMailAddress,
      })
      .from(users)
      .where(
        and(
          or(
            eq(users.emailAddress, emailAddress),
            eq(users.eduMailAddress, emailAddress),
          ),
          isNotNull(users.emailVerifiedAt),
        ),
      )
      .limit(1);
  },

  createPasswordResetTokenWithEmail(
    input: {
      userId: string;
      tokenHash: string;
      expiresAt: Date;
    },
    sendEmail: () => Promise<void>,
  ) {
    return db.transaction(async (tx) => {
      await tx
        .delete(passwordResetTokens)
        .where(eq(passwordResetTokens.userId, input.userId));

      await tx.insert(passwordResetTokens).values({
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
      });

      // Keep token creation and email delivery atomic: any delivery error rolls
      // back both the delete of a prior token and the insert of the new token.
      await sendEmail();
    });
  },

  findValidPasswordResetToken(tokenHash: string, now: Date = new Date()) {
    return db
      .select({
        passwordResetTokenId: passwordResetTokens.passwordResetTokenId,
        userId: passwordResetTokens.userId,
        expiresAt: passwordResetTokens.expiresAt,
      })
      .from(passwordResetTokens)
      .innerJoin(users, eq(passwordResetTokens.userId, users.userId))
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          gt(passwordResetTokens.expiresAt, now),
          isNotNull(users.emailVerifiedAt),
        ),
      )
      .limit(1);
  },

  resetPasswordWithToken(
    input: {
      tokenHash: string;
      hashedPassword: string;
    },
    now: Date = new Date(),
  ) {
    return db.transaction(async (tx) => {
      const [token] = await tx
        .select()
        .from(passwordResetTokens)
        .where(eq(passwordResetTokens.tokenHash, input.tokenHash))
        .limit(1)
        .for("update");

      if (!token) {
        return { status: "invalid_token" as const };
      }

      if (token.expiresAt <= now) {
        await tx
          .delete(passwordResetTokens)
          .where(
            eq(
              passwordResetTokens.passwordResetTokenId,
              token.passwordResetTokenId,
            ),
          );
        return { status: "invalid_token" as const };
      }

      const [updatedUser] = await tx
        .update(users)
        .set({
          hashedPassword: input.hashedPassword,
          updatedAt: now,
        })
        .where(
          and(eq(users.userId, token.userId), isNotNull(users.emailVerifiedAt)),
        )
        .returning({
          userId: users.userId,
        });

      await tx
        .delete(passwordResetTokens)
        .where(eq(passwordResetTokens.userId, token.userId));

      if (!updatedUser) {
        return { status: "invalid_token" as const };
      }

      await tx
        .delete(webSessions)
        .where(
          sql`${webSessions.sessionData}->'user'->>'userId' = ${token.userId}`,
        );

      return { status: "reset" as const, userId: updatedUser.userId };
    });
  },
};
