import { lte, sql } from "drizzle-orm";

import { db } from "../index.js";
import { authRateLimitCounters } from "../schema.js";
import { eduVerificationQueries } from "./edu-verification.queries.js";
import { loginQueries } from "./login.queries.js";
import { passwordResetQueries } from "./password-reset.queries.js";
import { signupQueries } from "./signup.queries.js";

export { eduVerificationQueries } from "./edu-verification.queries.js";
export { loginQueries } from "./login.queries.js";
export { passwordResetQueries } from "./password-reset.queries.js";
export { signupQueries } from "./signup.queries.js";

export const authQueries = {
  ...eduVerificationQueries,
  ...loginQueries,
  ...signupQueries,
  ...passwordResetQueries,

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
};
