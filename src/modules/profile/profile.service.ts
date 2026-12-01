import { NotFoundError } from "../../api/errors.js";
import { profileQueries } from "../../db/queries/profile.queries.js";
import type { UserProfileSummary } from "./profile.types.js";

export class ProfileService {
  async getMyProfile(userId: string): Promise<UserProfileSummary> {
    const identity = await profileQueries.findUserProfileIdentity(userId);
    if (!identity || !identity.username) {
      throw new NotFoundError("Profile not found");
    }

    const [statusRows, endorsementsReceived, hasRatedUniversity] =
      await Promise.all([
        profileQueries.countUserPostsByStatus(userId),
        profileQueries.countEndorsementsReceived(userId),
        profileQueries.hasUserRatedUniversity(userId),
      ]);

    const counts = {
      approvedPosts: 0,
      pendingPosts: 0,
      rejectedPosts: 0,
      hiddenPosts: 0,
    };

    for (const row of statusRows) {
      if (row.status === "published") counts.approvedPosts = row.total;
      else if (row.status === "pending") counts.pendingPosts = row.total;
      else if (row.status === "rejected") counts.rejectedPosts = row.total;
      else if (row.status === "hidden") counts.hiddenPosts = row.total;
    }

    const totalPosts =
      counts.approvedPosts +
      counts.pendingPosts +
      counts.rejectedPosts +
      counts.hiddenPosts;

    return {
      userId: identity.userId,
      username: identity.username,
      isVerified: identity.isVerified,
      role: identity.role,
      createdAt: identity.createdAt.toISOString(),
      university: {
        universityId: identity.universityId,
        name: identity.universityName,
        shortName: identity.universityShortName,
      },
      department: {
        departmentId: identity.departmentId,
        name: identity.departmentName,
        abbreviation: identity.departmentAbbreviation,
      },
      stats: {
        totalPosts,
        ...counts,
        endorsementsReceived,
      },
      hasRatedUniversity,
    };
  }
}

export const profileService = new ProfileService();
