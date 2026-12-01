import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";

import { db } from "../index.js";
import { votesQueries } from "./votes.queries.js";
import {
  departments,
  posts,
  postTags,
  postVotes,
  reports,
  tags,
  universities,
  universityDepartments,
  users,
} from "../schema.js";
import type {
  CreatePostInput,
  ListPostsQuery,
  MyPostItem,
  PostDetail,
  PostStatus,
  PostTagItem,
  UpdatePostInput,
} from "../../modules/posts/posts.types.js";

type AttachedTag = { tagId: string; name: string };

async function findTagsByPostIds(
  postIds: string[],
): Promise<Map<string, AttachedTag[]>> {
  const tagsByPostId = new Map<string, AttachedTag[]>();
  if (postIds.length === 0) return tagsByPostId;

  const tagsForPosts = await db
    .select({
      postId: postTags.postId,
      tagId: tags.tagId,
      name: tags.name,
    })
    .from(postTags)
    .innerJoin(tags, eq(postTags.tagId, tags.tagId))
    .where(inArray(postTags.postId, postIds))
    .orderBy(asc(tags.displayOrder), asc(tags.name));

  for (const tag of tagsForPosts) {
    const list = tagsByPostId.get(tag.postId) ?? [];
    list.push({ tagId: tag.tagId, name: tag.name });
    tagsByPostId.set(tag.postId, list);
  }

  return tagsByPostId;
}

/** Authors may only change posts that have not been approved yet. */
const AUTHOR_EDITABLE_STATUSES: PostStatus[] = ["pending", "rejected"];

export const postsQueries = {
  async listActiveTags(): Promise<PostTagItem[]> {
    return db
      .select({
        tagId: tags.tagId,
        name: tags.name,
        description: tags.description,
        displayOrder: tags.displayOrder,
      })
      .from(tags)
      .where(eq(tags.isActive, true))
      .orderBy(asc(tags.displayOrder), asc(tags.name));
  },

  async findActiveTagsByIds(tagIds: string[]): Promise<string[]> {
    if (tagIds.length === 0) return [];

    const found = await db
      .select({ tagId: tags.tagId })
      .from(tags)
      .where(and(inArray(tags.tagId, tagIds), eq(tags.isActive, true)));

    return found.map((t) => t.tagId);
  },

  async findUserAffiliation(userId: string) {
    const rows = await db
      .select({
        userId: users.userId,
        emailVerifiedAt: users.emailVerifiedAt,
        isVerified: users.isVerified,
        universityId: universities.universityId,
        universityName: universities.name,
        universityShortName: universities.shortName,
        departmentId: departments.departmentId,
        departmentName: departments.name,
        departmentAbbreviation: departments.abbreviation,
      })
      .from(users)
      .innerJoin(
        universityDepartments,
        eq(users.universityDepartmentId, universityDepartments.universityDepartmentId),
      )
      .innerJoin(
        universities,
        eq(universityDepartments.universityId, universities.universityId),
      )
      .innerJoin(
        departments,
        eq(universityDepartments.departmentId, departments.departmentId),
      )
      .where(eq(users.userId, userId))
      .limit(1);

    return rows[0] ?? null;
  },

  async createPost(
    userId: string,
    input: CreatePostInput,
    validTagIds: string[],
  ): Promise<string> {
    return db.transaction(async (tx) => {
      const [newPost] = await tx
        .insert(posts)
        .values({
          userId,
          title: input.title,
          content: input.content,
          sentiment: input.sentiment,
          status: "pending",
        })
        .returning({ postId: posts.postId });

      if (!newPost) {
        throw new Error("Failed to create post record");
      }

      if (validTagIds.length > 0) {
        await tx.insert(postTags).values(
          validTagIds.map((tagId) => ({
            postId: newPost.postId,
            tagId,
          })),
        );
      }

      return newPost.postId;
    });
  },

  async findPostAuthor(postId: string) {
    const rows = await db
      .select({
        postId: posts.postId,
        userId: posts.userId,
        status: posts.status,
      })
      .from(posts)
      .where(eq(posts.postId, postId))
      .limit(1);

    return rows[0] ?? null;
  },

  async getPostById(postId: string, currentUserId?: string): Promise<PostDetail | null> {
    const postRows = await db
      .select({
        postId: posts.postId,
        title: posts.title,
        content: posts.content,
        sentiment: posts.sentiment,
        status: posts.status,
        createdAt: posts.createdAt,
        updatedAt: posts.updatedAt,
        authorUserId: posts.userId,
        authorUsername: users.username,
        authorVerified: users.isVerified,
        universityId: universities.universityId,
        universityName: universities.name,
        universityShortName: universities.shortName,
        departmentId: departments.departmentId,
        departmentName: departments.name,
        departmentAbbreviation: departments.abbreviation,
      })
      .from(posts)
      .innerJoin(users, eq(posts.userId, users.userId))
      .innerJoin(
        universityDepartments,
        eq(users.universityDepartmentId, universityDepartments.universityDepartmentId),
      )
      .innerJoin(
        universities,
        eq(universityDepartments.universityId, universities.universityId),
      )
      .innerJoin(
        departments,
        eq(universityDepartments.departmentId, departments.departmentId),
      )
      .where(eq(posts.postId, postId))
      .limit(1);

    const post = postRows[0];
    if (!post) return null;

    // Fetch tags
    const attachedTags = await db
      .select({
        tagId: tags.tagId,
        name: tags.name,
      })
      .from(postTags)
      .innerJoin(tags, eq(postTags.tagId, tags.tagId))
      .where(eq(postTags.postId, postId))
      .orderBy(asc(tags.displayOrder), asc(tags.name));

    // Fetch vote summary
    const voteStats = await votesQueries.getVoteSummary(postId, currentUserId);

    return {
      postId: post.postId,
      title: post.title ?? null,
      content: post.content,
      sentiment: post.sentiment as PostDetail["sentiment"],
      status: post.status,
      createdAt: post.createdAt.toISOString(),
      updatedAt: post.updatedAt.toISOString(),
      university: {
        universityId: post.universityId,
        name: post.universityName,
        shortName: post.universityShortName,
      },
      department: {
        departmentId: post.departmentId,
        name: post.departmentName,
        abbreviation: post.departmentAbbreviation,
      },
      authorUsername: post.authorUsername?.trim() || "student",
      authorVerified: post.authorVerified,
      tags: attachedTags,
      score: voteStats.score,
      upvotes: voteStats.upvotes,
      downvotes: voteStats.downvotes,
      userVote: voteStats.userVote,
      isAuthor: currentUserId ? post.authorUserId === currentUserId : false,
    };
  },

  async listPosts(
    query: ListPostsQuery,
    currentUserId?: string,
  ): Promise<{ posts: PostDetail[]; total: number }> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(50, Math.max(1, query.limit ?? 20));
    const offset = (page - 1) * limit;

    const conditions = [eq(posts.status, "published")];

    if (query.universityId) {
      conditions.push(eq(universities.universityId, query.universityId));
    }
    if (query.departmentId) {
      conditions.push(eq(departments.departmentId, query.departmentId));
    }
    if (query.sentiment) {
      conditions.push(eq(posts.sentiment, query.sentiment));
    }
    if (query.tagId) {
      // Subquery filter for posts that have this tag
      conditions.push(
        sql`EXISTS (SELECT 1 FROM ${postTags} WHERE ${postTags.postId} = ${posts.postId} AND ${postTags.tagId} = ${query.tagId})`,
      );
    }

    const whereClause = and(...conditions);

    // Get total matching count
    const [totalResult] = await db
      .select({ total: count() })
      .from(posts)
      .innerJoin(users, eq(posts.userId, users.userId))
      .innerJoin(
        universityDepartments,
        eq(users.universityDepartmentId, universityDepartments.universityDepartmentId),
      )
      .innerJoin(
        universities,
        eq(universityDepartments.universityId, universities.universityId),
      )
      .innerJoin(
        departments,
        eq(universityDepartments.departmentId, departments.departmentId),
      )
      .where(whereClause);

    const total = Number(totalResult?.total ?? 0);

    // Vote aggregate expressions
    const scoreSql = sql<number>`COALESCE(SUM(${postVotes.voteType}), 0)`;
    const upvotesSql = sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = 1 THEN 1 ELSE 0 END), 0)`;
    const downvotesSql = sql<number>`COALESCE(SUM(CASE WHEN ${postVotes.voteType} = -1 THEN 1 ELSE 0 END), 0)`;

    // Select query
    const baseQuery = db
      .select({
        postId: posts.postId,
        title: posts.title,
        content: posts.content,
        sentiment: posts.sentiment,
        status: posts.status,
        createdAt: posts.createdAt,
        updatedAt: posts.updatedAt,
        authorUserId: posts.userId,
        authorUsername: users.username,
        authorVerified: users.isVerified,
        universityId: universities.universityId,
        universityName: universities.name,
        universityShortName: universities.shortName,
        departmentId: departments.departmentId,
        departmentName: departments.name,
        departmentAbbreviation: departments.abbreviation,
        score: scoreSql,
        upvotes: upvotesSql,
        downvotes: downvotesSql,
      })
      .from(posts)
      .innerJoin(users, eq(posts.userId, users.userId))
      .innerJoin(
        universityDepartments,
        eq(users.universityDepartmentId, universityDepartments.universityDepartmentId),
      )
      .innerJoin(
        universities,
        eq(universityDepartments.universityId, universities.universityId),
      )
      .innerJoin(
        departments,
        eq(universityDepartments.departmentId, departments.departmentId),
      )
      .leftJoin(postVotes, eq(posts.postId, postVotes.postId))
      .where(whereClause)
      .groupBy(
        posts.postId,
        posts.title,
        posts.content,
        posts.sentiment,
        posts.status,
        posts.publishedAt,
        posts.createdAt,
        posts.updatedAt,
        posts.userId,
        users.username,
        users.isVerified,
        universities.universityId,
        universities.name,
        universities.shortName,
        departments.departmentId,
        departments.name,
        departments.abbreviation,
      );

    if (query.sort === "top") {
      baseQuery.orderBy(desc(scoreSql), desc(posts.publishedAt), desc(posts.createdAt));
    } else {
      baseQuery.orderBy(desc(posts.publishedAt), desc(posts.createdAt));
    }

    const postRows = await baseQuery.limit(limit).offset(offset);

    if (postRows.length === 0) {
      return { posts: [], total };
    }

    const postIds = postRows.map((p) => p.postId);
    const tagsByPostId = await findTagsByPostIds(postIds);

    // Batch fetch user votes if currentUserId is provided
    const userVotesByPostId = new Map<string, 1 | -1>();
    if (currentUserId) {
      const userVotes = await db
        .select({
          postId: postVotes.postId,
          voteType: postVotes.voteType,
        })
        .from(postVotes)
        .where(
          and(
            inArray(postVotes.postId, postIds),
            eq(postVotes.userId, currentUserId),
          ),
        );

      for (const v of userVotes) {
        userVotesByPostId.set(v.postId, v.voteType as 1 | -1);
      }
    }

    const resultPosts: PostDetail[] = postRows.map((row) => ({
      postId: row.postId,
      title: row.title ?? null,
      content: row.content,
      sentiment: row.sentiment as PostDetail["sentiment"],
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      university: {
        universityId: row.universityId,
        name: row.universityName,
        shortName: row.universityShortName,
      },
      department: {
        departmentId: row.departmentId,
        name: row.departmentName,
        abbreviation: row.departmentAbbreviation,
      },
      authorUsername: row.authorUsername?.trim() || "student",
      authorVerified: row.authorVerified,
      tags: tagsByPostId.get(row.postId) ?? [],
      score: Number(row.score ?? 0),
      upvotes: Number(row.upvotes ?? 0),
      downvotes: Number(row.downvotes ?? 0),
      userVote: userVotesByPostId.get(row.postId) ?? null,
      isAuthor: currentUserId ? row.authorUserId === currentUserId : false,
    }));

    return { posts: resultPosts, total };
  },

  async deletePost(postId: string): Promise<void> {
    await db.transaction(async (tx) => {
      await tx.delete(postTags).where(eq(postTags.postId, postId));
      await tx.delete(postVotes).where(eq(postVotes.postId, postId));
      await tx.delete(reports).where(eq(reports.postId, postId));
      await tx.delete(posts).where(eq(posts.postId, postId));
    });
  },

  async listPostsByAuthor(
    userId: string,
    page: number,
    limit: number,
    status?: PostStatus,
  ): Promise<{ posts: MyPostItem[]; total: number }> {
    const whereClause = status
      ? and(eq(posts.userId, userId), eq(posts.status, status))
      : eq(posts.userId, userId);

    const [totalResult] = await db
      .select({ total: count() })
      .from(posts)
      .where(whereClause);
    const total = Number(totalResult?.total ?? 0);

    const postRows = await db
      .select({
        postId: posts.postId,
        title: posts.title,
        content: posts.content,
        sentiment: posts.sentiment,
        status: posts.status,
        rejectionReason: posts.rejectionReason,
        createdAt: posts.createdAt,
        updatedAt: posts.updatedAt,
        publishedAt: posts.publishedAt,
        universityId: universities.universityId,
        universityName: universities.name,
        universityShortName: universities.shortName,
        departmentId: departments.departmentId,
        departmentName: departments.name,
        departmentAbbreviation: departments.abbreviation,
      })
      .from(posts)
      .innerJoin(users, eq(posts.userId, users.userId))
      .innerJoin(
        universityDepartments,
        eq(users.universityDepartmentId, universityDepartments.universityDepartmentId),
      )
      .innerJoin(
        universities,
        eq(universityDepartments.universityId, universities.universityId),
      )
      .innerJoin(
        departments,
        eq(universityDepartments.departmentId, departments.departmentId),
      )
      .where(whereClause)
      .orderBy(desc(posts.createdAt))
      .limit(limit)
      .offset((page - 1) * limit);

    const tagsByPostId = await findTagsByPostIds(postRows.map((row) => row.postId));

    return {
      total,
      posts: postRows.map((row) => ({
        postId: row.postId,
        title: row.title ?? null,
        content: row.content,
        sentiment: row.sentiment as MyPostItem["sentiment"],
        status: row.status as PostStatus,
        rejectionReason: row.rejectionReason,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
        university: {
          universityId: row.universityId,
          name: row.universityName,
          shortName: row.universityShortName,
        },
        department: {
          departmentId: row.departmentId,
          name: row.departmentName,
          abbreviation: row.departmentAbbreviation,
        },
        tags: tagsByPostId.get(row.postId) ?? [],
      })),
    };
  },

  /**
   * Updates the text of an author's own unapproved post and (re)queues it for
   * approval. The status condition is part of the UPDATE so a post approved
   * between the author's read and write is never silently changed.
   */
  async updateEditablePostText(
    postId: string,
    userId: string,
    input: UpdatePostInput,
  ): Promise<{ postId: string } | null> {
    const [updated] = await db
      .update(posts)
      .set({
        title: input.title,
        content: input.content,
        status: "pending",
        rejectionReason: null,
      })
      .where(
        and(
          eq(posts.postId, postId),
          eq(posts.userId, userId),
          inArray(posts.status, AUTHOR_EDITABLE_STATUSES),
        ),
      )
      .returning({ postId: posts.postId });

    return updated ?? null;
  },

  async findPendingReport(postId: string, reporterUserId: string) {
    const rows = await db
      .select({ reportId: reports.reportId })
      .from(reports)
      .where(
        and(
          eq(reports.postId, postId),
          eq(reports.reporterUserId, reporterUserId),
          eq(reports.status, "pending"),
        ),
      )
      .limit(1);

    return rows[0] ?? null;
  },

  async createReport(params: {
    postId: string;
    reporterUserId: string;
    reason: string;
    description: string;
  }): Promise<string> {
    const [created] = await db
      .insert(reports)
      .values({
        postId: params.postId,
        reporterUserId: params.reporterUserId,
        reason: params.reason,
        description: params.description,
        status: "pending",
      })
      .returning({ reportId: reports.reportId });

    if (!created) {
      throw new Error("Failed to create report");
    }

    return created.reportId;
  },
};
