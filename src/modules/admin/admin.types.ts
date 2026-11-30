import type { TagRatingRubric, UniversityType } from "../../db/schema.js";

export type { TagRatingRubric, UniversityType };

export type AdminDashboardMetrics = {
  totalUsers: number;
  verifiedStudents: number;
  totalReviews: number;
  publishedReviews: number;
  hiddenReviews: number;
  pendingReviews: number;
  pendingReports: number;
  totalUniversities: number;
  totalDepartments: number;
  totalTags: number;
};

export type AdminReportItem = {
  reportId: string;
  postId: string;
  postContent: string;
  postStatus: string;
  postSentiment: string;
  reporterUserId: string;
  reporterUsername: string | null;
  authorUniversityName: string;
  authorDepartmentName: string;
  reason: string;
  description: string;
  status: string;
  createdAt: Date;
};

export type AdminPostItem = {
  postId: string;
  title: string | null;
  content: string;
  sentiment: string;
  status: string;
  rejectionReason: string | null;
  authorUserId: string;
  authorUsername: string | null;
  authorUniversityName: string;
  authorDepartmentName: string;
  authorVerified: boolean;
  score: number;
  upvotes: number;
  downvotes: number;
  reportsCount: number;
  createdAt: Date;
};

export type AdminUserItem = {
  userId: string;
  username: string | null;
  emailAddress: string;
  eduMailAddress: string | null;
  isVerified: boolean;
  emailVerifiedAt: Date | null;
  role: string;
  universityName: string | null;
  departmentName: string | null;
  postCount: number;
  createdAt: Date;
};

export type AdminUniversityItem = {
  universityId: string;
  name: string;
  shortName: string;
  universityType: string;
  eduMailDomains: string[];
  isActive: boolean;
  departmentsCount?: number;
};

export type AdminDepartmentItem = {
  departmentId: string;
  name: string;
  abbreviation: string;
  departmentType: string;
  isActive: boolean;
};

export type AdminTagItem = {
  tagId: string;
  name: string;
  description: string;
  longDescription: string;
  ratingRubric: TagRatingRubric | null;
  isActive: boolean;
  displayOrder: number;
};

export type ListReportsQuery = {
  status?: string;
  page?: number | string;
  limit?: number | string;
};

export type ListPostsAdminQuery = {
  status?: string;
  sentiment?: string;
  search?: string;
  universityId?: string;
  page?: number | string;
  limit?: number | string;
};

export type ListUsersAdminQuery = {
  search?: string;
  isVerified?: boolean | string;
  role?: string;
  page?: number | string;
  limit?: number | string;
};

export type UpdateReportStatusInput = {
  status: "pending" | "reviewed" | "dismissed" | "actioned";
};

export type UpdatePostStatusInput = {
  status: "published" | "hidden";
};

export type RejectPostInput = {
  reason?: string;
};

export type UpdateUserVerificationInput = {
  isVerified: boolean;
};

export type UpdateUserRoleInput = {
  role: "user" | "admin";
};

export type CreateUniversityInput = {
  name: string;
  shortName: string;
  universityType?: UniversityType;
  eduMailDomains?: string[];
  isActive?: boolean;
};

export type UpdateUniversityInput = {
  name?: string;
  shortName?: string;
  universityType?: UniversityType;
  eduMailDomains?: string[];
  isActive?: boolean;
};

export type CreateDepartmentInput = {
  name: string;
  abbreviation: string;
  departmentType: string;
  isActive?: boolean;
};

export type UpdateDepartmentInput = {
  name?: string;
  abbreviation?: string;
  departmentType?: string;
  isActive?: boolean;
};

export type CreateTagInput = {
  name: string;
  description: string;
  longDescription?: string;
  ratingRubric?: TagRatingRubric | null;
  displayOrder: number;
  isActive?: boolean;
};

export type UpdateTagInput = {
  name?: string;
  description?: string;
  longDescription?: string;
  ratingRubric?: TagRatingRubric | null;
  displayOrder?: number;
  isActive?: boolean;
};
