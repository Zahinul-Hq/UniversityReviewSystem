import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../api/errors.js";
import type {
  CreatePostInput,
  ListMyPostsQuery,
  ListPostsQuery,
  PaginatedMyPostsResult,
  PaginatedPostsResult,
  PostDetail,
  PostTagItem,
  ReportInput,
  Sentiment,
  UpdatePostInput,
} from "./posts.types.js";
import { POST_STATUSES, type PostStatus } from "../../db/schema.js";
import { postsQueries } from "../../db/queries/posts.queries.js";

const VALID_POST_STATUSES = new Set<PostStatus>(POST_STATUSES);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const VALID_SENTIMENTS = new Set<Sentiment>([
  "positive",
  "neutral",
  "negative",
]);

/** Shared by create and edit so both enforce identical text rules. */
function normalizePostText(input: UpdatePostInput): UpdatePostInput {
  const title = input.title?.trim();
  if (!title || title.length < 3) {
    throw new BadRequestError(
      "Review title must be at least 3 characters long",
    );
  }
  if (title.length > 50) {
    throw new BadRequestError(
      "Review title cannot exceed 50 characters",
    );
  }

  const content = input.content?.trim();
  if (!content || content.length < 10) {
    throw new BadRequestError(
      "Review content must be at least 10 characters long",
    );
  }
  if (content.length > 2000) {
    throw new BadRequestError(
      "Review content cannot exceed 2000 characters",
    );
  }

  return { title, content };
}

export class PostsService {
  async listTags(): Promise<PostTagItem[]> {
    return postsQueries.listActiveTags();
  }

  async createPost(
    userId: string,
    input: CreatePostInput,
  ): Promise<PostDetail> {
    const { title, content } = normalizePostText(input);

    if (!VALID_SENTIMENTS.has(input.sentiment)) {
      throw new BadRequestError(
        "Sentiment must be 'positive', 'neutral', or 'negative'",
      );
    }

    const affiliation = await postsQueries.findUserAffiliation(userId);
    if (!affiliation) {
      throw new NotFoundError("User account or affiliation not found");
    }

    if (!affiliation.emailVerifiedAt) {
      throw new ForbiddenError(
        "Verify your signup email before posting reviews",
      );
    }

    const rawTagIds = Array.isArray(input.tagIds) ? input.tagIds : [];
    const uniqueTagIds = Array.from(new Set(rawTagIds));
    if (uniqueTagIds.length < 1) {
      throw new BadRequestError("Select at least 1 topic tag for your review");
    }
    if (uniqueTagIds.length > 2) {
      throw new BadRequestError("You can attach at most 2 tags per review");
    }

    for (const id of uniqueTagIds) {
      if (typeof id !== "string" || !UUID_REGEX.test(id)) {
        throw new BadRequestError("Invalid tag ID format");
      }
    }

    const validTagIds = await postsQueries.findActiveTagsByIds(uniqueTagIds);
    if (validTagIds.length !== uniqueTagIds.length) {
      throw new BadRequestError(
        "One or more selected tags do not exist or are inactive",
      );
    }

    const postId = await postsQueries.createPost(
      userId,
      {
        title,
        content,
        sentiment: input.sentiment,
        tagIds: validTagIds,
      },
      validTagIds,
    );

    const post = await postsQueries.getPostById(postId, userId);
    if (!post) {
      throw new Error("Created post could not be retrieved");
    }

    return post;
  }

  async listPosts(
    query: ListPostsQuery,
    currentUserId?: string,
  ): Promise<PaginatedPostsResult> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));

    if (query.universityId && !UUID_REGEX.test(query.universityId)) {
      throw new BadRequestError("Invalid university ID format");
    }
    if (query.departmentId && !UUID_REGEX.test(query.departmentId)) {
      throw new BadRequestError("Invalid department ID format");
    }
    if (query.tagId && !UUID_REGEX.test(query.tagId)) {
      throw new BadRequestError("Invalid tag ID format");
    }
    if (query.sentiment && !VALID_SENTIMENTS.has(query.sentiment)) {
      throw new BadRequestError("Invalid sentiment filter");
    }
    if (query.sort && query.sort !== "newest" && query.sort !== "top") {
      throw new BadRequestError("Sort must be 'newest' or 'top'");
    }

    const { posts, total } = await postsQueries.listPosts(
      {
        ...query,
        page,
        limit,
      },
      currentUserId,
    );

    const totalPages = Math.ceil(total / limit) || 1;

    return {
      posts,
      pagination: {
        total,
        page,
        limit,
        totalPages,
      },
    };
  }

  async getPostById(
    postId: string,
    currentUserId?: string,
  ): Promise<PostDetail> {
    if (!UUID_REGEX.test(postId)) {
      throw new BadRequestError("Invalid post ID format");
    }

    const post = await postsQueries.getPostById(postId, currentUserId);
    if (!post || post.status !== "published") {
      throw new NotFoundError("Review not found");
    }

    return post;
  }

  async deletePost(
    postId: string,
    currentUserId: string,
  ): Promise<{ message: string }> {
    if (!UUID_REGEX.test(postId)) {
      throw new BadRequestError("Invalid post ID format");
    }

    const author = await postsQueries.findPostAuthor(postId);
    if (!author) {
      throw new NotFoundError("Review not found");
    }

    if (author.userId !== currentUserId) {
      throw new ForbiddenError("You are not authorized to delete this review");
    }

    await postsQueries.deletePost(postId);
    return { message: "Review deleted successfully" };
  }

  async listMyPosts(
    currentUserId: string,
    query: ListMyPostsQuery,
  ): Promise<PaginatedMyPostsResult> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));

    if (query.status && !VALID_POST_STATUSES.has(query.status)) {
      throw new BadRequestError("Invalid status filter");
    }

    const { posts, total } = await postsQueries.listPostsByAuthor(
      currentUserId,
      page,
      limit,
      query.status,
    );

    return {
      posts,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async updatePost(
    postId: string,
    currentUserId: string,
    input: UpdatePostInput,
  ): Promise<{ message: string }> {
    if (!UUID_REGEX.test(postId)) {
      throw new BadRequestError("Invalid post ID format");
    }

    const text = normalizePostText(input);

    const author = await postsQueries.findPostAuthor(postId);
    if (!author) {
      throw new NotFoundError("Review not found");
    }
    if (author.userId !== currentUserId) {
      throw new ForbiddenError("You are not authorized to edit this review");
    }
    if (author.status !== "pending" && author.status !== "rejected") {
      throw new ConflictError("Only pending or rejected reviews can be edited");
    }

    const updated = await postsQueries.updateEditablePostText(
      postId,
      currentUserId,
      text,
    );
    if (!updated) {
      // The status changed (e.g. approved) between the check and the update.
      throw new ConflictError("Only pending or rejected reviews can be edited");
    }

    return {
      message: "Review updated and sent for admin approval",
    };
  }

  async reportPost(
    postId: string,
    currentUserId: string,
    input: ReportInput,
  ): Promise<{ message: string }> {
    if (!UUID_REGEX.test(postId)) {
      throw new BadRequestError("Invalid post ID format");
    }

    const reason = input.reason?.trim();
    if (!reason || reason.length < 3 || reason.length > 100) {
      throw new BadRequestError(
        "Report reason must be between 3 and 100 characters",
      );
    }

    const description = input.description?.trim() ?? "";
    if (description.length > 500) {
      throw new BadRequestError(
        "Report description cannot exceed 500 characters",
      );
    }

    const post = await postsQueries.findPostAuthor(postId);
    if (!post || post.status !== "published") {
      throw new NotFoundError("Review not found");
    }

    if (post.userId === currentUserId) {
      throw new BadRequestError("You cannot report your own review");
    }

    const existingReport = await postsQueries.findPendingReport(
      postId,
      currentUserId,
    );
    if (existingReport) {
      throw new ConflictError(
        "You have already submitted a pending report for this review",
      );
    }

    await postsQueries.createReport({
      postId,
      reporterUserId: currentUserId,
      reason,
      description,
    });

    return {
      message:
        "Report submitted successfully. Our team will review the content.",
    };
  }
}

export const postsService = new PostsService();
