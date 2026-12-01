import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  profileQueries: {
    findUserProfileIdentity: vi.fn(),
    countUserPostsByStatus: vi.fn(),
    countEndorsementsReceived: vi.fn(),
    hasUserRatedUniversity: vi.fn(),
  },
}));

vi.mock("../src/db/queries/profile.queries.js", () => ({
  profileQueries: mocks.profileQueries,
}));

import { ProfileService } from "../src/modules/profile/profile.service.js";

const VALID_USER_ID = "11111111-1111-4111-8111-111111111111";

describe("ProfileService", () => {
  const service = new ProfileService();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns profile summary with campus info, post breakdown, endorsements, and rating status", async () => {
    const createdAt = new Date("2025-09-12T10:00:00.000Z");
    mocks.profileQueries.findUserProfileIdentity.mockResolvedValue({
      userId: VALID_USER_ID,
      username: "campus_owl",
      isVerified: true,
      role: "user",
      createdAt,
      universityId: "u-1",
      universityName: "North South University",
      universityShortName: "NSU",
      departmentId: "d-1",
      departmentName: "Computer Science & Engineering",
      departmentAbbreviation: "CSE",
    });
    mocks.profileQueries.countUserPostsByStatus.mockResolvedValue([
      { status: "published", total: 2 },
      { status: "pending", total: 1 },
      { status: "rejected", total: 1 },
    ]);
    mocks.profileQueries.countEndorsementsReceived.mockResolvedValue(14);
    mocks.profileQueries.hasUserRatedUniversity.mockResolvedValue(true);

    const profile = await service.getMyProfile(VALID_USER_ID);

    expect(profile).toEqual({
      userId: VALID_USER_ID,
      username: "campus_owl",
      isVerified: true,
      role: "user",
      createdAt: createdAt.toISOString(),
      university: {
        universityId: "u-1",
        name: "North South University",
        shortName: "NSU",
      },
      department: {
        departmentId: "d-1",
        name: "Computer Science & Engineering",
        abbreviation: "CSE",
      },
      stats: {
        totalPosts: 4,
        approvedPosts: 2,
        pendingPosts: 1,
        rejectedPosts: 1,
        hiddenPosts: 0,
        endorsementsReceived: 14,
      },
      hasRatedUniversity: true,
    });
  });

  it("throws NotFoundError when user identity or username is missing", async () => {
    mocks.profileQueries.findUserProfileIdentity.mockResolvedValue(null);

    await expect(service.getMyProfile(VALID_USER_ID)).rejects.toMatchObject({
      statusCode: 404,
      message: "Profile not found",
    });
  });
});
