import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  scoreSystemQueries: {
    listAllUniversities: vi.fn(),
    listAllUniversityTagScoringData: vi.fn(),
    listAllPublishedPostsWithVotes: vi.fn(),
    findUniversity: vi.fn(),
    getUniversityTagScoringData: vi.fn(),
    getUniversityPostsWithVotes: vi.fn(),
  },
}));

vi.mock("../src/db/queries/scoreSystem.queries.js", () => ({
  scoreSystemQueries: mocks.scoreSystemQueries,
}));

import { ScoreSystemService } from "../src/modules/scoreSystem/scoreSystem.service.js";

const UNI_A = "11111111-1111-4111-8111-111111111111";
const UNI_B = "22222222-2222-4222-8222-222222222222";
const TAG_1 = "33333333-3333-4333-8333-333333333333";
const POST_1 = "44444444-4444-4444-8444-444444444444";
const USER_1 = "55555555-5555-4555-8555-555555555555";

describe("ScoreSystemService.listUniversityScoreSummaries", () => {
  const service = new ScoreSystemService();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("produces the exact same blended score as getUniversityScoreSummary for each university", async () => {
    const tagData = {
      tagId: TAG_1,
      name: "Faculty",
      description: "Teaching clarity and mentorship.",
      averageRating: 4.0,
      reviewCount: 2,
      reviewSum: 8.0,
    };
    const postData = {
      tagId: TAG_1,
      postId: POST_1,
      userId: USER_1,
      sentiment: "positive",
      authorVerified: true,
      verifiedUserAgreeVotes: 5,
      nonVerifiedUserAgreeVotes: 0,
      verifiedUserDisagreeVotes: 0,
      nonVerifiedUserDisagreeVotes: 0,
    };

    mocks.scoreSystemQueries.listAllUniversities.mockResolvedValue([
      { universityId: UNI_A, name: "Alpha University", shortName: "AU" },
      { universityId: UNI_B, name: "Beta University", shortName: "BU" },
    ]);
    mocks.scoreSystemQueries.listAllUniversityTagScoringData.mockResolvedValue([
      { universityId: UNI_A, ...tagData },
    ]);
    mocks.scoreSystemQueries.listAllPublishedPostsWithVotes.mockResolvedValue([
      { universityId: UNI_A, ...postData },
    ]);

    mocks.scoreSystemQueries.findUniversity.mockResolvedValue({
      universityId: UNI_A,
      name: "Alpha University",
    });
    mocks.scoreSystemQueries.getUniversityTagScoringData.mockResolvedValue([
      tagData,
    ]);
    mocks.scoreSystemQueries.getUniversityPostsWithVotes.mockResolvedValue([
      postData,
    ]);

    const [listResult, detailResult] = await Promise.all([
      service.listUniversityScoreSummaries(),
      service.getUniversityScoreSummary(UNI_A),
    ]);

    expect(listResult).toHaveLength(2);
    expect(listResult[0]).toEqual({
      universityId: UNI_A,
      name: "Alpha University",
      shortName: "AU",
      averageRating: detailResult.overallRating,
      reviewCount: detailResult.totalReviewCount,
      postCount: detailResult.totalPostCount,
    });
    expect(listResult[1]).toEqual({
      universityId: UNI_B,
      name: "Beta University",
      shortName: "BU",
      averageRating: null,
      reviewCount: 0,
      postCount: 0,
    });
  });
});
