import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  reviewQueries: {
    hasUserReviewed: vi.fn(),
    findUserSubmittedReview: vi.fn(),
    listActiveTags: vi.fn(),
    findUserReviewEligibility: vi.fn(),
    createUniversityReviewAtomic: vi.fn(),
    findUniversity: vi.fn(),
    listUniversityTagAverages: vi.fn(),
    listUniversitySummaries: vi.fn(),
  },
}));

vi.mock("../src/db/queries/reviews.queries.js", () => ({
  reviewQueries: mocks.reviewQueries,
}));

import { UniversityReviewService } from "../src/modules/reviews/university-reviews/university-reviews.service.js";
import { UserReviewService } from "../src/modules/reviews/user-reviews/user-reviews.service.js";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const UNIVERSITY_ID = "22222222-2222-4222-8222-222222222222";
const FIRST_TAG_ID = "33333333-3333-4333-8333-333333333333";
const SECOND_TAG_ID = "44444444-4444-4444-8444-444444444444";

describe("UserReviewService", () => {
  const service = new UserReviewService();
  const allRatings = [
    { tagId: FIRST_TAG_ID, rating: 4 },
    { tagId: SECOND_TAG_ID, rating: 5 },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.reviewQueries.hasUserReviewed.mockResolvedValue(false);
    mocks.reviewQueries.findUserSubmittedReview.mockResolvedValue(null);
    mocks.reviewQueries.listActiveTags.mockResolvedValue([
      {
        tagId: FIRST_TAG_ID,
        name: "Academics & Co-curricular",
        description: "Coursework rigor and labs.",
        longDescription: "Covers coursework, exams, and academic competitions.",
        ratingRubric: null,
      },
      {
        tagId: SECOND_TAG_ID,
        name: "Faculty",
        description: "Teaching clarity and mentorship.",
        longDescription: "Evaluates instructors and advising quality.",
        ratingRubric: null,
      },
    ]);
    mocks.reviewQueries.createUniversityReviewAtomic.mockResolvedValue({
      status: "created",
    });
  });

  it("returns submitted review receipt when user has already reviewed", async () => {
    const submittedReview = {
      submittedAt: new Date("2026-11-25T00:00:00Z"),
      ratings: [
        {
          tagId: FIRST_TAG_ID,
          name: "Academics & Co-curricular",
          description: "Coursework rigor and labs.",
          rating: 4,
          isActive: true,
        },
      ],
    };
    mocks.reviewQueries.findUserSubmittedReview.mockResolvedValue(
      submittedReview,
    );

    await expect(service.getUserReviewStatus(USER_ID)).resolves.toEqual({
      hasReviewed: true,
      review: submittedReview,
    });
  });

  it("returns hasReviewed false with null review when user has not reviewed", async () => {
    mocks.reviewQueries.findUserSubmittedReview.mockResolvedValue(null);

    await expect(service.getUserReviewStatus(USER_ID)).resolves.toEqual({
      hasReviewed: false,
      review: null,
    });
  });

  it("only permits verified users to submit reviews", async () => {
    mocks.reviewQueries.createUniversityReviewAtomic.mockResolvedValue({
      status: "unverified",
    });

    await expect(
      service.postUniversityReview(USER_ID, allRatings),
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  it("rejects empty, out-of-range, malformed, or duplicate tag ratings before writing", async () => {
    await expect(service.postUniversityReview(USER_ID, [])).rejects.toMatchObject(
      { statusCode: 400 },
    );

    await expect(
      service.postUniversityReview(USER_ID, [
        { tagId: FIRST_TAG_ID, rating: 6 },
        { tagId: SECOND_TAG_ID, rating: 5 },
      ]),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      service.postUniversityReview(USER_ID, [
        { tagId: FIRST_TAG_ID, rating: 4 },
        { tagId: FIRST_TAG_ID, rating: 5 },
      ]),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(
      mocks.reviewQueries.createUniversityReviewAtomic,
    ).not.toHaveBeenCalled();
  });

  it("enforces all-or-nothing atomicity when submitted tags do not match active DB tags", async () => {
    mocks.reviewQueries.createUniversityReviewAtomic.mockResolvedValue({
      status: "active_tags_mismatch",
    });

    await expect(
      service.postUniversityReview(USER_ID, [
        { tagId: FIRST_TAG_ID, rating: 4 },
      ]),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("rejects a second review by the same user", async () => {
    mocks.reviewQueries.createUniversityReviewAtomic.mockResolvedValue({
      status: "already_reviewed",
    });

    await expect(
      service.postUniversityReview(USER_ID, allRatings),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("stores the complete set of tag ratings atomically for the verified user", async () => {
    await service.postUniversityReview(USER_ID, allRatings);

    expect(
      mocks.reviewQueries.createUniversityReviewAtomic,
    ).toHaveBeenCalledWith(USER_ID, allRatings);
  });
});

describe("UniversityReviewService", () => {
  const service = new UniversityReviewService();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists university-wide average ratings and distinct rater counts", async () => {
    const universitySummaries = [
      {
        universityId: UNIVERSITY_ID,
        name: "North University",
        shortName: "NU",
        averageRating: 4.2,
        reviewCount: 12,
      },
    ];
    mocks.reviewQueries.listUniversitySummaries.mockResolvedValue(
      universitySummaries,
    );

    await expect(service.listUniversities()).resolves.toEqual(
      universitySummaries,
    );
  });

  it("returns per-category averages for an existing university", async () => {
    const tagAverages = [
      {
        tagId: FIRST_TAG_ID,
        name: "Academics & Co-curricular",
        description: "",
        averageRating: 4,
        reviewCount: 2,
      },
    ];
    mocks.reviewQueries.findUniversity.mockResolvedValue({
      universityId: UNIVERSITY_ID,
    });
    mocks.reviewQueries.listUniversityTagAverages.mockResolvedValue(tagAverages);

    await expect(
      service.getUniversityTagAverages(UNIVERSITY_ID),
    ).resolves.toEqual(tagAverages);
  });

  it("rejects malformed or unknown university IDs", async () => {
    await expect(
      service.getUniversityTagAverages("invalid"),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.reviewQueries.findUniversity).not.toHaveBeenCalled();

    mocks.reviewQueries.findUniversity.mockResolvedValue(null);
    await expect(
      service.getUniversityTagAverages(UNIVERSITY_ID),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(mocks.reviewQueries.listUniversityTagAverages).not.toHaveBeenCalled();
  });
});
