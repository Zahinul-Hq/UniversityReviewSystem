import type { PostStatus } from "../../db/schema.js";
import type { VoteInput, VoteSummary, VoteType } from "../votes/votes.types.js";

export type { PostStatus, VoteInput, VoteSummary, VoteType };

export type Sentiment = "positive" | "neutral" | "negative";

export type PostTagItem = {
  tagId: string;
  name: string;
  description: string;
  displayOrder: number;
};

export type UniversitySummary = {
  universityId: string;
  name: string;
  shortName: string;
};

export type DepartmentSummary = {
  departmentId: string;
  name: string;
  abbreviation: string;
};

export type PostDetail = {
  postId: string;
  title: string | null;
  content: string;
  sentiment: Sentiment;
  status: string;
  createdAt: string;
  updatedAt: string;
  university: UniversitySummary;
  department: DepartmentSummary;
  authorUsername: string;
  authorVerified: boolean;
  tags: { tagId: string; name: string }[];
  score: number;
  upvotes: number;
  downvotes: number;
  userVote: 1 | -1 | null;
  isAuthor: boolean;
};

export type CreatePostInput = {
  title: string;
  content: string;
  sentiment: Sentiment;
  tagIds: string[];
};

export type UpdatePostInput = {
  title: string;
  content: string;
};

export type MyPostItem = {
  postId: string;
  title: string | null;
  content: string;
  sentiment: Sentiment;
  status: PostStatus;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  university: UniversitySummary;
  department: DepartmentSummary;
  tags: { tagId: string; name: string }[];
};

export type ListMyPostsQuery = {
  page?: number;
  limit?: number;
  status?: PostStatus;
};

export type PaginatedMyPostsResult = {
  posts: MyPostItem[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export type ReportInput = {
  reason: string;
  description?: string;
};

export type ListPostsQuery = {
  page?: number;
  limit?: number;
  universityId?: string;
  departmentId?: string;
  tagId?: string;
  sentiment?: Sentiment;
  sort?: "newest" | "top";
};

export type PaginatedPostsResult = {
  posts: PostDetail[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};
