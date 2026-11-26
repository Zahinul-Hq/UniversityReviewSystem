import { BadRequestError, NotFoundError } from "../../api/errors.js";
import { scoreSystemQueries } from "../../db/queries/scoreSystem.queries.js";
import type {
  PostScoringDataWithVotes,
  TagAverageScoreOfUniversityWithPosts,
  TagAvgerageScoreOfUniversityWithPosts,
  UniversityScoreListItem,
  UniversityScoreSummary,
  UniversityTagScoringData,
} from "./scoreSystem.types.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MIN_VERIFIED_REVIEWS_FOR_POSTS = 1;
const FULL_EFFECT_NET_VOTES = 50;
const VERIFIED_VOTE_POWER = 2;
const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

function computeBlendedTagScores(
  tags: UniversityTagScoringData[],
  postsByTagId: Map<string, PostScoringDataWithVotes[]>,
): TagAverageScoreOfUniversityWithPosts[] {
  const finalTagAverage: TagAverageScoreOfUniversityWithPosts[] = [];

  for (const tag of tags) {
    if (tag.reviewCount < MIN_VERIFIED_REVIEWS_FOR_POSTS) {
      finalTagAverage.push({
        tagId: tag.tagId,
        name: tag.name,
        description: tag.description,
        averageRating: tag.averageRating,
        reviewCount: tag.reviewCount,
        postCount: 0,
      });
      continue;
    }

    if (tag.averageRating === null) {
      throw new Error(`Average rating for tag ${tag.tagId} is null`);
    }

    const universityPostsByTag = postsByTagId.get(tag.tagId) ?? [];
    let finalPostRatingPerTag = 0.0;
    let finalPostWeightPerTag = 0.0;

    for (const post of universityPostsByTag) {
      const netvotes =
        post.nonVerifiedUserAgreeVotes +
        post.verifiedUserAgreeVotes * VERIFIED_VOTE_POWER -
        (post.nonVerifiedUserDisagreeVotes +
          post.verifiedUserDisagreeVotes * VERIFIED_VOTE_POWER);

      let fadeFactor = 1.0;
      if (netvotes < 0) {
        fadeFactor =
          1 - Math.min(-netvotes, FULL_EFFECT_NET_VOTES) / FULL_EFFECT_NET_VOTES;
      }

      const agreementScore = Math.max(netvotes, 0);
      const agreementProgress =
        Math.min(agreementScore, FULL_EFFECT_NET_VOTES) / FULL_EFFECT_NET_VOTES;
      const postWeight = Math.max(1, agreementScore / FULL_EFFECT_NET_VOTES);

      const initialScoreForPost = post.authorVerified ? 0.1 : 0.05;
      let startRating = tag.averageRating;
      let postRating = tag.averageRating;

      if (post.sentiment === "positive") {
        startRating = clamp(
          tag.averageRating * (1 + initialScoreForPost * fadeFactor),
          1,
          5,
        );
        postRating = startRating + (5 - startRating) * agreementProgress;
      } else if (post.sentiment === "negative") {
        startRating = clamp(
          tag.averageRating * (1 - initialScoreForPost * fadeFactor),
          1,
          5,
        );
        postRating = startRating - (startRating - 1) * agreementProgress;
      }

      finalPostRatingPerTag += postRating * postWeight;
      finalPostWeightPerTag += postWeight;
    }

    const totalDenominator = tag.reviewCount + finalPostWeightPerTag;
    const averagePostRatingPerTag =
      totalDenominator > 0
        ? (tag.reviewSum + finalPostRatingPerTag) / totalDenominator
        : tag.averageRating;

    finalTagAverage.push({
      tagId: tag.tagId,
      name: tag.name,
      description: tag.description,
      averageRating: Number(averagePostRatingPerTag.toFixed(2)),
      reviewCount: tag.reviewCount,
      postCount: universityPostsByTag.length,
    });
  }

  return finalTagAverage;
}

function summarizeBlendedTags(tags: TagAverageScoreOfUniversityWithPosts[]) {
  const ratedTags = tags.filter((t) => typeof t.averageRating === "number");
  const overallRating =
    ratedTags.length > 0
      ? Number(
          (
            ratedTags.reduce((sum, t) => sum + (t.averageRating ?? 0), 0) /
            ratedTags.length
          ).toFixed(2),
        )
      : null;

  const totalReviewCount = Math.max(...tags.map((t) => t.reviewCount), 0);
  const totalPostCount = tags.reduce((sum, t) => sum + t.postCount, 0);

  return { overallRating, totalReviewCount, totalPostCount };
}

export class ScoreSystemService {
  async listUniversityScoreSummaries(): Promise<UniversityScoreListItem[]> {
    const [allUniversities, allTagScores, allPosts] = await Promise.all([
      scoreSystemQueries.listAllUniversities(),
      scoreSystemQueries.listAllUniversityTagScoringData(),
      scoreSystemQueries.listAllPublishedPostsWithVotes(),
    ]);

    const tagsByUniversity = new Map<string, UniversityTagScoringData[]>();
    for (const row of allTagScores) {
      const existing = tagsByUniversity.get(row.universityId);
      if (existing) {
        existing.push(row);
      } else {
        tagsByUniversity.set(row.universityId, [row]);
      }
    }

    const postsByUniversityAndTag = new Map<
      string,
      Map<string, PostScoringDataWithVotes[]>
    >();
    for (const post of allPosts) {
      let byTag = postsByUniversityAndTag.get(post.universityId);
      if (!byTag) {
        byTag = new Map<string, PostScoringDataWithVotes[]>();
        postsByUniversityAndTag.set(post.universityId, byTag);
      }
      const existing = byTag.get(post.tagId);
      if (existing) {
        existing.push(post);
      } else {
        byTag.set(post.tagId, [post]);
      }
    }

    return allUniversities.map((university) => {
      const tagRows = tagsByUniversity.get(university.universityId) ?? [];
      if (tagRows.length === 0) {
        return {
          universityId: university.universityId,
          name: university.name,
          shortName: university.shortName,
          averageRating: null,
          reviewCount: 0,
          postCount: 0,
        };
      }

      const postsByTagId =
        postsByUniversityAndTag.get(university.universityId) ?? new Map();
      const blendedTags = computeBlendedTagScores(tagRows, postsByTagId);
      const { overallRating, totalReviewCount, totalPostCount } =
        summarizeBlendedTags(blendedTags);

      return {
        universityId: university.universityId,
        name: university.name,
        shortName: university.shortName,
        averageRating: overallRating,
        reviewCount: totalReviewCount,
        postCount: totalPostCount,
      };
    });
  }

  async getUniversityReviewScore(
    universityId: string,
  ): Promise<TagAvgerageScoreOfUniversityWithPosts[]> {
    if (!UUID_REGEX.test(universityId)) {
      throw new BadRequestError("Invalid university ID format");
    }

    const universityRecord = await scoreSystemQueries.findUniversity(universityId);
    if (!universityRecord) {
      throw new NotFoundError("University not found");
    }

    const tags = await scoreSystemQueries.getUniversityTagScoringData(universityId);
    if (!tags || tags.length === 0) {
      throw new NotFoundError("Tags not found for the given university");
    }

    const eligibleTagIds = tags
      .filter((tag) => tag.reviewCount >= MIN_VERIFIED_REVIEWS_FOR_POSTS)
      .map((tag) => tag.tagId);

    const postsWithVotes =
      eligibleTagIds.length > 0
        ? await scoreSystemQueries.getUniversityPostsWithVotes(
            universityId,
            eligibleTagIds,
          )
        : [];

    const postsByTagId = new Map<string, PostScoringDataWithVotes[]>();
    for (const post of postsWithVotes) {
      const existing = postsByTagId.get(post.tagId);
      if (existing) {
        existing.push(post);
      } else {
        postsByTagId.set(post.tagId, [post]);
      }
    }

    return computeBlendedTagScores(tags, postsByTagId);
  }

  async getUniversityScoreSummary(
    universityId: string,
  ): Promise<UniversityScoreSummary> {
    const tags = await this.getUniversityReviewScore(universityId);
    const { overallRating, totalReviewCount, totalPostCount } =
      summarizeBlendedTags(tags);

    return {
      universityId,
      tags,
      overallRating,
      totalReviewCount,
      totalPostCount,
    };
  }
}

export const scoreSystemService = new ScoreSystemService();
