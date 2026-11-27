import { asc, eq, sql } from "drizzle-orm";

import { db } from "../index.js";
import {
  tags,
  universities,
  universityDepartments,
  universityReviewRatings,
  universityReviews,
  users,
} from "../schema.js";
import type {
  AtomicReviewCreateResult,
  ReviewTag,
  ReviewTagRating,
  UniversityReviewSummary,
  UniversityTagAverage,
  UserSubmittedReview,
} from "../../modules/reviews/reviews.types.js";

export const reviewQueries = {
  async listActiveTags(): Promise<ReviewTag[]> {
    return db
      .select({
        tagId: tags.tagId,
        name: tags.name,
        description: tags.description,
        longDescription: tags.longDescription,
        ratingRubric: tags.ratingRubric,
      })
      .from(tags)
      .where(eq(tags.isActive, true))
      .orderBy(asc(tags.displayOrder));
  },

  async findUserReviewEligibility(userId: string) {
    const [user] = await db
      .select({
        isVerified: users.isVerified,
        universityId: universityDepartments.universityId,
      })
      .from(users)
      .innerJoin(
        universityDepartments,
        eq(users.universityDepartmentId, universityDepartments.universityDepartmentId),
      )
      .where(eq(users.userId, userId))
      .limit(1);

    return user ?? null;
  },

  async hasUserReviewed(userId: string): Promise<boolean> {
    const [review] = await db
      .select({ reviewId: universityReviews.reviewId })
      .from(universityReviews)
      .where(eq(universityReviews.userId, userId))
      .limit(1);

    return Boolean(review);
  },

  async findUserSubmittedReview(userId: string): Promise<UserSubmittedReview | null> {
    const [review] = await db
      .select({
        reviewId: universityReviews.reviewId,
        createdAt: universityReviews.createdAt,
      })
      .from(universityReviews)
      .where(eq(universityReviews.userId, userId))
      .limit(1);

    if (!review) {
      return null;
    }

    const ratings = await db
      .select({
        tagId: tags.tagId,
        name: tags.name,
        description: tags.description,
        rating: universityReviewRatings.rating,
        isActive: tags.isActive,
      })
      .from(universityReviewRatings)
      .innerJoin(tags, eq(universityReviewRatings.tagId, tags.tagId))
      .where(eq(universityReviewRatings.reviewId, review.reviewId))
      .orderBy(asc(tags.displayOrder), asc(tags.name));

    return {
      submittedAt: review.createdAt,
      ratings: ratings.map((row) => ({
        tagId: row.tagId,
        name: row.name,
        description: row.description,
        rating: Number(row.rating),
        isActive: row.isActive,
      })),
    };
  },

  async findUniversity(universityId: string) {
    const [university] = await db
      .select({ universityId: universities.universityId })
      .from(universities)
      .where(eq(universities.universityId, universityId))
      .limit(1);

    return university ?? null;
  },

  async listUniversityTagAverages(
    universityId: string,
  ): Promise<UniversityTagAverage[]> {
    const ratingsByTag = db
      .select({
        tagId: universityReviewRatings.tagId,
        averageRating:
          sql<number>`avg(${universityReviewRatings.rating})::float8`.as(
            "average_rating",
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

    return db
      .select({
        tagId: tags.tagId,
        name: tags.name,
        description: tags.description,
        averageRating: ratingsByTag.averageRating,
        reviewCount: sql<number>`coalesce(${ratingsByTag.reviewCount}, 0)::int`,
      })
      .from(tags)
      .leftJoin(ratingsByTag, eq(tags.tagId, ratingsByTag.tagId))
      .where(eq(tags.isActive, true))
      .orderBy(asc(tags.displayOrder));
  },

  async listUniversitySummaries(): Promise<UniversityReviewSummary[]> {
    return db
      .select({
        universityId: universities.universityId,
        name: universities.name,
        shortName: universities.shortName,
        averageRating:
          sql<number | null>`avg(${universityReviewRatings.rating})::float8`,
        reviewCount:
          sql<number>`count(distinct ${universityReviews.userId})::int`,
      })
      .from(universities)
      .leftJoin(
        universityDepartments,
        eq(universities.universityId, universityDepartments.universityId),
      )
      .leftJoin(
        users,
        eq(universityDepartments.universityDepartmentId, users.universityDepartmentId),
      )
      .leftJoin(universityReviews, eq(users.userId, universityReviews.userId))
      .leftJoin(
        universityReviewRatings,
        eq(universityReviews.reviewId, universityReviewRatings.reviewId),
      )
      .where(eq(universities.isActive, true))
      .groupBy(
        universities.universityId,
        universities.name,
        universities.shortName,
      )
      .orderBy(asc(universities.name));
  },

  async createUniversityReviewAtomic(
    userId: string,
    tagRatings: ReviewTagRating[],
  ): Promise<AtomicReviewCreateResult> {
    return db.transaction(async (tx) => {
      const [eligibility] = await tx
        .select({
          isVerified: users.isVerified,
          universityId: universityDepartments.universityId,
        })
        .from(users)
        .innerJoin(
          universityDepartments,
          eq(
            users.universityDepartmentId,
            universityDepartments.universityDepartmentId,
          ),
        )
        .where(eq(users.userId, userId))
        .limit(1);

      if (!eligibility) {
        return { status: "not_found" } as const;
      }

      if (!eligibility.isVerified) {
        return { status: "unverified" } as const;
      }

      const [existingReview] = await tx
        .select({ reviewId: universityReviews.reviewId })
        .from(universityReviews)
        .where(eq(universityReviews.userId, userId))
        .limit(1);

      if (existingReview) {
        return { status: "already_reviewed" } as const;
      }

      const activeTags = await tx
        .select({ tagId: tags.tagId })
        .from(tags)
        .where(eq(tags.isActive, true));

      if (activeTags.length === 0) {
        return { status: "no_active_tags" } as const;
      }

      const activeTagIds = new Set(
        activeTags.map((tag) => tag.tagId.toLowerCase()),
      );
      const submittedTagIds = new Set(
        tagRatings.map((item) => item.tagId.toLowerCase()),
      );

      if (
        tagRatings.length !== activeTagIds.size ||
        submittedTagIds.size !== activeTagIds.size ||
        [...submittedTagIds].some((tagId) => !activeTagIds.has(tagId))
      ) {
        return { status: "active_tags_mismatch" } as const;
      }

      const [review] = await tx
        .insert(universityReviews)
        .values({ userId })
        .onConflictDoNothing({ target: universityReviews.userId })
        .returning({ reviewId: universityReviews.reviewId });

      if (!review) {
        return { status: "already_reviewed" } as const;
      }

      const insertedRatings = await tx
        .insert(universityReviewRatings)
        .values(
          tagRatings.map(({ tagId, rating }) => ({
            reviewId: review.reviewId,
            tagId,
            rating,
          })),
        )
        .returning({ tagId: universityReviewRatings.tagId });

      if (insertedRatings.length !== activeTagIds.size) {
        throw new Error(
          "Atomic university review submission failed: incomplete rating rows written",
        );
      }

      return { status: "created" } as const;
    });
  },
};
