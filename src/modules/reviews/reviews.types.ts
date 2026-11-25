import type { TagRatingRubric } from "../../db/schema.js";

export type { TagRatingRubric };

export type ReviewTagRating = {
  tagId: string;
  rating: number;
};

export type ReviewTag = {
  tagId: string;
  name: string;
  description: string;
  longDescription: string;
  ratingRubric: TagRatingRubric | null;
};

export type UniversityTagAverage = {
  tagId: string;
  name: string;
  description: string;
  averageRating: number | null;
  reviewCount: number;
};

export type UniversityReviewSummary = {
  universityId: string;
  name: string;
  shortName: string;
  averageRating: number | null;
  reviewCount: number;
};

export type UserSubmittedTagRating = {
  tagId: string;
  name: string;
  description: string;
  rating: number;
  isActive: boolean;
};

export type UserSubmittedReview = {
  submittedAt: Date;
  ratings: UserSubmittedTagRating[];
};

export type UserReviewStatus = {
  hasReviewed: boolean;
  review: UserSubmittedReview | null;
};

export type AtomicReviewCreateResult =
  | { status: "created" }
  | { status: "not_found" }
  | { status: "unverified" }
  | { status: "already_reviewed" }
  | { status: "no_active_tags" }
  | { status: "active_tags_mismatch" };
