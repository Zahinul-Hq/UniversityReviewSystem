import { and, count, eq } from "drizzle-orm";

import { db } from "../index.js";
import {
  departments,
  posts,
  postVotes,
  universities,
  universityDepartments,
  universityReviews,
  users,
} from "../schema.js";

export type UserProfileIdentityRow = {
  userId: string;
  username: string | null;
  isVerified: boolean;
  role: string;
  createdAt: Date;
  universityId: string;
  universityName: string;
  universityShortName: string;
  departmentId: string;
  departmentName: string;
  departmentAbbreviation: string;
};

export type PostStatusCountRow = {
  status: string;
  total: number;
};

export const profileQueries = {
  async findUserProfileIdentity(
    userId: string,
  ): Promise<UserProfileIdentityRow | null> {
    const rows = await db
      .select({
        userId: users.userId,
        username: users.username,
        isVerified: users.isVerified,
        role: users.role,
        createdAt: users.createdAt,
        universityId: universities.universityId,
        universityName: universities.name,
        universityShortName: universities.shortName,
        departmentId: departments.departmentId,
        departmentName: departments.name,
        departmentAbbreviation: departments.abbreviation,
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
      .innerJoin(
        departments,
        eq(universityDepartments.departmentId, departments.departmentId),
      )
      .where(eq(users.userId, userId))
      .limit(1);

    return rows[0] ?? null;
  },

  async countUserPostsByStatus(userId: string): Promise<PostStatusCountRow[]> {
    const rows = await db
      .select({
        status: posts.status,
        total: count(),
      })
      .from(posts)
      .where(eq(posts.userId, userId))
      .groupBy(posts.status);

    return rows.map((row) => ({
      status: row.status,
      total: Number(row.total ?? 0),
    }));
  },

  async countEndorsementsReceived(userId: string): Promise<number> {
    const [row] = await db
      .select({ total: count() })
      .from(postVotes)
      .innerJoin(posts, eq(postVotes.postId, posts.postId))
      .where(
        and(
          eq(posts.userId, userId),
          eq(posts.status, "published"),
          eq(postVotes.voteType, 1),
        ),
      );

    return Number(row?.total ?? 0);
  },

  async hasUserRatedUniversity(userId: string): Promise<boolean> {
    const rows = await db
      .select({ reviewId: universityReviews.reviewId })
      .from(universityReviews)
      .where(eq(universityReviews.userId, userId))
      .limit(1);

    return rows.length > 0;
  },
};
