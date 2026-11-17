export type TagAverageScoreOfUniversityWithPosts = {
  tagId: string;
  name: string;
  description: string;
  averageRating: number | null;
  reviewCount: number;
  postCount: number;
};

export type TagAvgerageScoreOfUniversityWithPosts = TagAverageScoreOfUniversityWithPosts;

export type UniversityTagScoringData = {
  tagId: string;
  name: string;
  description: string;
  averageRating: number | null;
  reviewCount: number;
  reviewSum: number;
};

export type PostForScoring = {
  postId: string;
  userId: string;
  sentiment: string;
  authorVerified: boolean;
};

export type PostVotesBreakdown = {
  verifiedUserAgreeVotes: number;
  nonVerifiedUserAgreeVotes: number;
  verifiedUserDisagreeVotes: number;
  nonVerifiedUserDisagreeVotes: number;
};

export type PostScoringDataWithVotes = PostForScoring &
  PostVotesBreakdown & {
    tagId: string;
  };

export type UniversityScoreSummary = {
  universityId: string;
  tags: TagAverageScoreOfUniversityWithPosts[];
  overallRating: number | null;
  totalReviewCount: number;
  totalPostCount: number;
};
