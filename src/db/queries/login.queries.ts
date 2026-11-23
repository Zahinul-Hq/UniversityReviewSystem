import { eq, or } from "drizzle-orm";

import { db } from "../index.js";
import { users } from "../schema.js";

export const loginQueries = {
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
