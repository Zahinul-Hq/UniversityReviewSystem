import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../../api/errors.js";
import type {
  ReviewTag,
  ReviewTagRating,
  UserReviewStatus,
} from "../reviews.types.js";
import { reviewQueries } from "../../../db/queries/reviews.queries.js";
import { UUID_REGEX } from "../reviews.validation.js";

export class UserReviewService {
  async isUserAlreadyReviewedUniversity(userId: string): Promise<boolean> {
    return reviewQueries.hasUserReviewed(userId);
  }

  async getUserReviewStatus(userId: string): Promise<UserReviewStatus> {
    const review = await reviewQueries.findUserSubmittedReview(userId);
    return {
      hasReviewed: Boolean(review),
      review,
    };
  }

  async getAllTagDetails(): Promise<ReviewTag[]> {
    return reviewQueries.listActiveTags();
  }

  async postUniversityReview(
    userId: string,
    tagRatings: ReviewTagRating[],
  ): Promise<void> {
    if (!Array.isArray(tagRatings) || tagRatings.length === 0) {
      throw new BadRequestError(
        "Provide a rating from 1 to 5 for every active review tag",
      );
    }

    const submittedTagIds = new Set<string>();
    for (const tagRating of tagRatings) {
      if (
        !tagRating ||
        typeof tagRating.tagId !== "string" ||
        !UUID_REGEX.test(tagRating.tagId)
      ) {
        throw new BadRequestError("Invalid review tag ID format");
      }
      if (
        !Number.isInteger(tagRating.rating) ||
        tagRating.rating < 1 ||
        tagRating.rating > 5
      ) {
        throw new BadRequestError("Ratings must be whole numbers from 1 to 5");
      }
      const normalizedTagId = tagRating.tagId.toLowerCase();
      if (submittedTagIds.has(normalizedTagId)) {
        throw new BadRequestError("Each review tag can only be rated once");
      }
      submittedTagIds.add(normalizedTagId);
    }

    const outcome = await reviewQueries.createUniversityReviewAtomic(
      userId,
      tagRatings,
    );

    switch (outcome.status) {
      case "created":
        return;
      case "not_found":
        throw new NotFoundError(
          "User account or university affiliation not found",
        );
      case "unverified":
        throw new ForbiddenError(
          "Your account must be verified before reviewing a university",
        );
      case "already_reviewed":
        throw new ConflictError("You have already reviewed your university");
      case "no_active_tags":
        throw new BadRequestError("No active review tags are available");
      case "active_tags_mismatch":
        throw new BadRequestError(
          "Provide a rating from 1 to 5 for every active review tag",
        );
    }
  }
}

export const userReviewService = new UserReviewService();
