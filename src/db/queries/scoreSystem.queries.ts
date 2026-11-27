import { and, asc, eq, inArray, sql } from "drizzle-orm";

import { db } from "../index.js";
import {
  posts,
  postTags,
  postVotes,
  tags,
  universities,
  universityDepartments,
  universityReviewRatings,
  universityReviews,
  users,
} from "../schema.js";
import type {
  PostForScoring,
  PostScoringDataWithVotes,
  PostVotesBreakdown,
  UniversityPostScoringRow,
  UniversityTagScoringData,
  UniversityTagScoringRow,
} from "../../modules/scoreSystem/scoreSystem.types.js";

export const scoreSystemQueries = {
  async listAllUniversities() {
    return db
      .select({
        universityId: universities.universityId,
        name: universities.name,
        shortName: universities.shortName,
      })
      .from(universities)
      .where(eq(universities.isActive, true))
      .orderBy(asc(universities.name));
  },

  async listAllUniversityTagScoringData(): Promise<UniversityTagScoringRow[]> {
    const activeTags = await db
      .select({
        tagId: tags.tagId,
        name: tags.name,
        description: tags.description,
      })
      .from(tags)
      .where(eq(tags.isActive, true))
      .orderBy(asc(tags.displayOrder));

    const ratingsByUniversityAndTag = await db
      .select({
        universityId: universityDepartments.universityId,
        tagId: universityReviewRatings.tagId,
        averageRating:
          sql<number>`avg(${universityReviewRatings.rating})::float8`,
        reviewSum:
          sql<number>`COALESCE(sum(${universityReviewRatings.rating}), 0)::float8`,
        reviewCount: sql<number>`count(*)::int`,
      })
      .from(universityReviewRatings)
      .innerJoin(
        universityReviews,
        eq(universityReviewRatings.reviewId, universityReviews.reviewId),
      )
      .innerJoin(users, eq(universityReviews.userId, users.userId))
      .innerJoin(
        universityDepartments,
        eq(
          users.universityDepartmentId,
          universityDepartments.universityDepartmentId,
        ),
      )
      .groupBy(
        universityDepartments.universityId,
        universityReviewRatings.tagId,
      );

    const tagMap = new Map(activeTags.map((tag) => [tag.tagId, tag]));
    const rows: UniversityTagScoringRow[] = [];

    for (const row of ratingsByUniversityAndTag) {
      const tag = tagMap.get(row.tagId);
      if (!tag) continue;
      rows.push({
        universityId: row.universityId,
        tagId: tag.tagId,
        name: tag.name,
        description: tag.description,
        averageRating:
          row.averageRating !== null ? Number(row.averageRating) : null,
        reviewSum: Number(row.reviewSum),
        reviewCount: Number(row.reviewCount),
      });
    }

    return rows;
  },

  async listAllPublishedPostsWithVotes(): Promise<UniversityPostScoringRow[]> {
    const votesByPost = db
      .select({
        postId: postVotes.postId,
        verifiedUserAgreeVotes: sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = 1 AND ${users.isVerified} = true THEN 1 ELSE 0 END), 0)::int`.as(
          "verified_user_agree_votes",
        ),
        nonVerifiedUserAgreeVotes: sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = 1 AND ${users.isVerified} = false THEN 1 ELSE 0 END), 0)::int`.as(
          "non_verified_user_agree_votes",
        ),
        verifiedUserDisagreeVotes: sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = -1 AND ${users.isVerified} = true THEN 1 ELSE 0 END), 0)::int`.as(
          "verified_user_disagree_votes",
        ),
        nonVerifiedUserDisagreeVotes: sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = -1 AND ${users.isVerified} = false THEN 1 ELSE 0 END), 0)::int`.as(
          "non_verified_user_disagree_votes",
        ),
      })
      .from(postVotes)
      .innerJoin(users, eq(postVotes.userId, users.userId))
      .groupBy(postVotes.postId)
      .as("votes_by_post");

    const rows = await db
      .select({
        universityId: universityDepartments.universityId,
        tagId: postTags.tagId,
        postId: posts.postId,
        userId: posts.userId,
        sentiment: posts.sentiment,
        authorVerified: users.isVerified,
        verifiedUserAgreeVotes: sql<number>`COALESCE(${votesByPost.verifiedUserAgreeVotes}, 0)::int`,
        nonVerifiedUserAgreeVotes: sql<number>`COALESCE(${votesByPost.nonVerifiedUserAgreeVotes}, 0)::int`,
        verifiedUserDisagreeVotes: sql<number>`COALESCE(${votesByPost.verifiedUserDisagreeVotes}, 0)::int`,
        nonVerifiedUserDisagreeVotes: sql<number>`COALESCE(${votesByPost.nonVerifiedUserDisagreeVotes}, 0)::int`,
      })
      .from(posts)
      .innerJoin(users, eq(posts.userId, users.userId))
      .innerJoin(
        universityDepartments,
        eq(
          users.universityDepartmentId,
          universityDepartments.universityDepartmentId,
        ),
      )
      .innerJoin(postTags, eq(posts.postId, postTags.postId))
      .innerJoin(tags, eq(postTags.tagId, tags.tagId))
      .leftJoin(votesByPost, eq(posts.postId, votesByPost.postId))
      .where(and(eq(posts.status, "published"), eq(tags.isActive, true)));

    return rows.map((row) => ({
      universityId: row.universityId,
      tagId: row.tagId,
      postId: row.postId,
      userId: row.userId,
      sentiment: row.sentiment,
      authorVerified: Boolean(row.authorVerified),
      verifiedUserAgreeVotes: Number(row.verifiedUserAgreeVotes),
      nonVerifiedUserAgreeVotes: Number(row.nonVerifiedUserAgreeVotes),
      verifiedUserDisagreeVotes: Number(row.verifiedUserDisagreeVotes),
      nonVerifiedUserDisagreeVotes: Number(row.nonVerifiedUserDisagreeVotes),
    }));
  },

  async findUniversity(universityId: string) {
    const [university] = await db
      .select({
        universityId: universities.universityId,
        name: universities.name,
      })
      .from(universities)
      .where(eq(universities.universityId, universityId))
      .limit(1);

    return university ?? null;
  },

  async getUniversityTagScoringData(
    universityId: string,
  ): Promise<UniversityTagScoringData[]> {
    const ratingsByTag = db
      .select({
        tagId: universityReviewRatings.tagId,
        averageRating:
          sql<number>`avg(${universityReviewRatings.rating})::float8`.as(
            "average_rating",
          ),
        reviewSum:
          sql<number>`COALESCE(sum(${universityReviewRatings.rating}), 0)::float8`.as(
            "review_sum",
          ),
        reviewCount: sql<number>`count(*)::int`.as("review_count"),
      })
      .from(universityReviewRatings)
      .innerJoin(
        universityReviews,
        eq(universityReviewRatings.reviewId, universityReviews.reviewId),
      )
      .innerJoin(users, eq(universityReviews.userId, users.userId))
      .innerJoin(
        universityDepartments,
        eq(users.universityDepartmentId, universityDepartments.universityDepartmentId),
      )
      .where(eq(universityDepartments.universityId, universityId))
      .groupBy(universityReviewRatings.tagId)
      .as("ratings_by_tag");

    const rows = await db
      .select({
        tagId: tags.tagId,
        name: tags.name,
        description: tags.description,
        averageRating: ratingsByTag.averageRating,
        reviewSum: sql<number>`COALESCE(${ratingsByTag.reviewSum}, 0)::float8`,
        reviewCount: sql<number>`COALESCE(${ratingsByTag.reviewCount}, 0)::int`,
      })
      .from(tags)
      .leftJoin(ratingsByTag, eq(tags.tagId, ratingsByTag.tagId))
      .where(eq(tags.isActive, true))
      .orderBy(asc(tags.displayOrder));

    return rows.map((row) => ({
      tagId: row.tagId,
      name: row.name,
      description: row.description,
      averageRating: row.averageRating !== null ? Number(row.averageRating) : null,
      reviewSum: Number(row.reviewSum),
      reviewCount: Number(row.reviewCount),
    }));
  },

  async getUniversityPostsWithVotes(
    universityId: string,
    tagIds?: string[],
  ): Promise<PostScoringDataWithVotes[]> {
    const votesByPost = db
      .select({
        postId: postVotes.postId,
        verifiedUserAgreeVotes: sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = 1 AND ${users.isVerified} = true THEN 1 ELSE 0 END), 0)::int`.as("verified_user_agree_votes"),
        nonVerifiedUserAgreeVotes: sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = 1 AND ${users.isVerified} = false THEN 1 ELSE 0 END), 0)::int`.as("non_verified_user_agree_votes"),
        verifiedUserDisagreeVotes: sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = -1 AND ${users.isVerified} = true THEN 1 ELSE 0 END), 0)::int`.as("verified_user_disagree_votes"),
        nonVerifiedUserDisagreeVotes: sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = -1 AND ${users.isVerified} = false THEN 1 ELSE 0 END), 0)::int`.as("non_verified_user_disagree_votes"),
      })
      .from(postVotes)
      .innerJoin(users, eq(postVotes.userId, users.userId))
      .groupBy(postVotes.postId)
      .as("votes_by_post");

    const whereClause =
      tagIds && tagIds.length > 0
        ? and(
            eq(universityDepartments.universityId, universityId),
            eq(posts.status, "published"),
            inArray(postTags.tagId, tagIds),
          )
        : and(
            eq(universityDepartments.universityId, universityId),
            eq(posts.status, "published"),
          );

    const rows = await db
      .select({
        tagId: postTags.tagId,
        postId: posts.postId,
        userId: posts.userId,
        sentiment: posts.sentiment,
        authorVerified: users.isVerified,
        verifiedUserAgreeVotes: sql<number>`COALESCE(${votesByPost.verifiedUserAgreeVotes}, 0)::int`,
        nonVerifiedUserAgreeVotes: sql<number>`COALESCE(${votesByPost.nonVerifiedUserAgreeVotes}, 0)::int`,
        verifiedUserDisagreeVotes: sql<number>`COALESCE(${votesByPost.verifiedUserDisagreeVotes}, 0)::int`,
        nonVerifiedUserDisagreeVotes: sql<number>`COALESCE(${votesByPost.nonVerifiedUserDisagreeVotes}, 0)::int`,
      })
      .from(posts)
      .innerJoin(users, eq(posts.userId, users.userId))
      .innerJoin(
        universityDepartments,
        eq(users.universityDepartmentId, universityDepartments.universityDepartmentId),
      )
      .innerJoin(postTags, eq(posts.postId, postTags.postId))
      .leftJoin(votesByPost, eq(posts.postId, votesByPost.postId))
      .where(whereClause);

    return rows.map((row) => ({
      tagId: row.tagId,
      postId: row.postId,
      userId: row.userId,
      sentiment: row.sentiment,
      authorVerified: Boolean(row.authorVerified),
      verifiedUserAgreeVotes: Number(row.verifiedUserAgreeVotes),
      nonVerifiedUserAgreeVotes: Number(row.nonVerifiedUserAgreeVotes),
      verifiedUserDisagreeVotes: Number(row.verifiedUserDisagreeVotes),
      nonVerifiedUserDisagreeVotes: Number(row.nonVerifiedUserDisagreeVotes),
    }));
  },

  async getReviewSumByTag(universityId: string, tagId: string): Promise<number> {
    const [row] = await db
      .select({
        totalSum: sql<number>`COALESCE(SUM(${universityReviewRatings.rating}), 0)::float8`,
      })
      .from(universityReviewRatings)
      .innerJoin(
        universityReviews,
        eq(universityReviewRatings.reviewId, universityReviews.reviewId),
      )
      .innerJoin(users, eq(universityReviews.userId, users.userId))
      .innerJoin(
        universityDepartments,
        eq(users.universityDepartmentId, universityDepartments.universityDepartmentId),
      )
      .where(
        and(
          eq(universityDepartments.universityId, universityId),
          eq(universityReviewRatings.tagId, tagId),
        ),
      );

    return Number(row?.totalSum ?? 0);
  },

  async getReviewCountByTag(universityId: string, tagId: string): Promise<number> {
    const [row] = await db
      .select({
        totalCount: sql<number>`count(*)::int`,
      })
      .from(universityReviewRatings)
      .innerJoin(
        universityReviews,
        eq(universityReviewRatings.reviewId, universityReviews.reviewId),
      )
      .innerJoin(users, eq(universityReviews.userId, users.userId))
      .innerJoin(
        universityDepartments,
        eq(users.universityDepartmentId, universityDepartments.universityDepartmentId),
      )
      .where(
        and(
          eq(universityDepartments.universityId, universityId),
          eq(universityReviewRatings.tagId, tagId),
        ),
      );

    return Number(row?.totalCount ?? 0);
  },

  async listPostsByTag(
    universityId: string,
    tagId: string,
  ): Promise<PostForScoring[]> {
    const rows = await db
      .select({
        postId: posts.postId,
        userId: posts.userId,
        sentiment: posts.sentiment,
        authorVerified: users.isVerified,
      })
      .from(posts)
      .innerJoin(users, eq(posts.userId, users.userId))
      .innerJoin(
        universityDepartments,
        eq(users.universityDepartmentId, universityDepartments.universityDepartmentId),
      )
      .innerJoin(postTags, eq(posts.postId, postTags.postId))
      .where(
        and(
          eq(universityDepartments.universityId, universityId),
          eq(postTags.tagId, tagId),
          eq(posts.status, "published"),
        ),
      );

    return rows;
  },

  async listVotesByPost(postId: string): Promise<PostVotesBreakdown> {
    const [row] = await db
      .select({
        verifiedUserAgreeVotes: sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = 1 AND ${users.isVerified} = true THEN 1 ELSE 0 END), 0)::int`,
        nonVerifiedUserAgreeVotes: sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = 1 AND ${users.isVerified} = false THEN 1 ELSE 0 END), 0)::int`,
        verifiedUserDisagreeVotes: sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = -1 AND ${users.isVerified} = true THEN 1 ELSE 0 END), 0)::int`,
        nonVerifiedUserDisagreeVotes: sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = -1 AND ${users.isVerified} = false THEN 1 ELSE 0 END), 0)::int`,
      })
      .from(postVotes)
      .innerJoin(users, eq(postVotes.userId, users.userId))
      .where(eq(postVotes.postId, postId));

    return {
      verifiedUserAgreeVotes: Number(row?.verifiedUserAgreeVotes ?? 0),
      nonVerifiedUserAgreeVotes: Number(row?.nonVerifiedUserAgreeVotes ?? 0),
      verifiedUserDisagreeVotes: Number(row?.verifiedUserDisagreeVotes ?? 0),
      nonVerifiedUserDisagreeVotes: Number(row?.nonVerifiedUserDisagreeVotes ?? 0),
    };
  },

  async isVerifiedUser(userId: string): Promise<boolean> {
    const [row] = await db
      .select({ isVerified: users.isVerified })
      .from(users)
      .where(eq(users.userId, userId))
      .limit(1);

    return Boolean(row?.isVerified);
  },
};
