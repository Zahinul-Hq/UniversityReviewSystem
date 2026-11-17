import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  scoreSystemQueries: {
    findUniversity: vi.fn(),
    getUniversityTagScoringData: vi.fn(),
    getUniversityPostsWithVotes: vi.fn(),
  },
}));

vi.mock("../src/db/queries/scoreSystem.queries.js", () => ({
  scoreSystemQueries: mocks.scoreSystemQueries,
}));

import { ScoreSystemService } from "../src/modules/scoreSystem/scoreSystem.service.js";

const UNIVERSITY_ID = "11111111-1111-4111-8111-111111111111";
const TAG_ID = "22222222-2222-4222-8222-222222222222";
const POST_ID = "33333333-3333-4333-8333-333333333333";
const USER_ID = "44444444-4444-4444-8444-444444444444";

describe("ScoreSystemService", () => {
  const service = new ScoreSystemService();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getUniversityReviewScore", () => {
    it("rejects invalid university ID format", async () => {
      await expect(
        service.getUniversityReviewScore("invalid-uuid"),
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it("rejects non-existent university", async () => {
      mocks.scoreSystemQueries.findUniversity.mockResolvedValue(null);

      await expect(
        service.getUniversityReviewScore(UNIVERSITY_ID),
      ).rejects.toMatchObject({ statusCode: 404 });
    });

    it("gates posts when verified reviews are fewer than 5", async () => {
      mocks.scoreSystemQueries.findUniversity.mockResolvedValue({
        universityId: UNIVERSITY_ID,
        name: "Test University",
      });
      mocks.scoreSystemQueries.getUniversityTagScoringData.mockResolvedValue([
        {
          tagId: TAG_ID,
          name: "Academics",
          description: "Quality of courses",
          averageRating: 4.0,
          reviewCount: 3,
          reviewSum: 12.0,
        },
      ]);

      const result = await service.getUniversityReviewScore(UNIVERSITY_ID);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        tagId: TAG_ID,
        name: "Academics",
        description: "Quality of courses",
        averageRating: 4.0,
        reviewCount: 3,
        postCount: 0,
      });
      expect(
        mocks.scoreSystemQueries.getUniversityPostsWithVotes,
      ).not.toHaveBeenCalled();
    });

    it("factors community posts and votes into the rating when reviews >= 5", async () => {
      mocks.scoreSystemQueries.findUniversity.mockResolvedValue({
        universityId: UNIVERSITY_ID,
        name: "Test University",
      });
      mocks.scoreSystemQueries.getUniversityTagScoringData.mockResolvedValue([
        {
          tagId: TAG_ID,
          name: "Academics",
          description: "Quality of courses",
          averageRating: 4.0,
          reviewCount: 5,
          reviewSum: 20.0,
        },
      ]);

      mocks.scoreSystemQueries.getUniversityPostsWithVotes.mockResolvedValue([
        {
          tagId: TAG_ID,
          postId: POST_ID,
          userId: USER_ID,
          sentiment: "positive",
          authorVerified: true,
          verifiedUserAgreeVotes: 10,
          nonVerifiedUserAgreeVotes: 5,
          verifiedUserDisagreeVotes: 0,
          nonVerifiedUserDisagreeVotes: 0,
        },
      ]);

      const result = await service.getUniversityReviewScore(UNIVERSITY_ID);

      expect(result).toHaveLength(1);
      expect(result[0].postCount).toBe(1);
      expect(result[0].reviewCount).toBe(5);
      // With positive sentiment and agreement, averageRating should be slightly higher than 4.0
      expect(result[0].averageRating).toBeGreaterThan(4.0);
    });

    it("applies negative sentiment and fade factor correctly", async () => {
      mocks.scoreSystemQueries.findUniversity.mockResolvedValue({
        universityId: UNIVERSITY_ID,
        name: "Test University",
      });
      mocks.scoreSystemQueries.getUniversityTagScoringData.mockResolvedValue([
        {
          tagId: TAG_ID,
          name: "Campus Life",
          description: "Social scene",
          averageRating: 3.5,
          reviewCount: 6,
          reviewSum: 21.0,
        },
      ]);

      mocks.scoreSystemQueries.getUniversityPostsWithVotes.mockResolvedValue([
        {
          tagId: TAG_ID,
          postId: POST_ID,
          userId: USER_ID,
          sentiment: "negative",
          authorVerified: false,
          verifiedUserAgreeVotes: 0,
          nonVerifiedUserAgreeVotes: 0,
          verifiedUserDisagreeVotes: 5,
          nonVerifiedUserDisagreeVotes: 2,
        },
      ]);

      const result = await service.getUniversityReviewScore(UNIVERSITY_ID);

      expect(result).toHaveLength(1);
      expect(result[0].postCount).toBe(1);
      expect(result[0].averageRating).toBeLessThanOrEqual(3.5);
    });
  });

  describe("getUniversityScoreSummary", () => {
    it("returns calculated overall rating and totals across tags", async () => {
      mocks.scoreSystemQueries.findUniversity.mockResolvedValue({
        universityId: UNIVERSITY_ID,
        name: "Test University",
      });
      mocks.scoreSystemQueries.getUniversityTagScoringData.mockResolvedValue([
        {
          tagId: TAG_ID,
          name: "Academics",
          description: "Quality of courses",
          averageRating: 4.2,
          reviewCount: 3,
          reviewSum: 12.6,
        },
      ]);

      const summary = await service.getUniversityScoreSummary(UNIVERSITY_ID);

      expect(summary.universityId).toBe(UNIVERSITY_ID);
      expect(summary.overallRating).toBe(4.2);
      expect(summary.totalReviewCount).toBe(3);
      expect(summary.totalPostCount).toBe(0);
      expect(summary.tags).toHaveLength(1);
    });
  });
});
