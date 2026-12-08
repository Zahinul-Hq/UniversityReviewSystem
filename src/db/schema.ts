import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type { SessionData } from "express-session";

export const UNIVERSITY_TYPES = [
  "Public",
  "Private",
  "International",
] as const;
export type UniversityType = (typeof UNIVERSITY_TYPES)[number];

export const universities = pgTable(
  "university",
  {
    universityId: uuid("university_id").primaryKey().defaultRandom(),
    name: varchar("name").notNull(),
    shortName: varchar("short_name").notNull(),
    universityType: varchar("university_type").notNull().default("Public"),
    eduMailDomains: text("edu_mail_domains")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    unique("university_name_unique").on(table.name),
    check(
      "university_type_check",
      sql`${table.universityType} in ('Public', 'Private', 'International')`,
    ),
  ],
);

export const departments = pgTable(
  "department",
  {
    departmentId: uuid("department_id").primaryKey().defaultRandom(),
    name: varchar("name").notNull(),
    abbreviation: varchar("abbreviation").notNull(),
    departmentType: varchar("department_type").notNull(),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    unique("department_name_unique").on(table.name),
    unique("department_abbreviation_unique").on(table.abbreviation),
  ],
);

export const universityDepartments = pgTable(
  "university_department",
  {
    universityDepartmentId: uuid("university_department_id")
      .primaryKey()
      .defaultRandom(),
    universityId: uuid("university_id")
      .notNull()
      .references(() => universities.universityId),
    departmentId: uuid("department_id")
      .notNull()
      .references(() => departments.departmentId),
    isActive: boolean("is_active").notNull(),
  },
  (table) => [
    unique("university_department_uni_dept_unique").on(
      table.universityId,
      table.departmentId,
    ),
  ],
);

export const users = pgTable(
  "users",
  {
    userId: uuid("user_id").primaryKey().defaultRandom(),
    universityDepartmentId: uuid("university_department_id")
      .references(() => universityDepartments.universityDepartmentId),
    username: varchar("username"),
    emailAddress: varchar("email_address").notNull(),
    eduMailAddress: varchar("edu_mail_address"),
    hashedPassword: varchar("hashed_password").notNull(),
    emailVerifiedAt: timestamp("email_verified_at"),
    isVerified: boolean("is_verified").notNull().default(false),
    role: varchar("role").notNull().default("user"),
    isBanned: boolean("is_banned").notNull().default(false),
    banReason: text("ban_reason"),
    bannedAt: timestamp("banned_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique("users_username_unique").on(table.username),
    unique("users_email_address_unique").on(table.emailAddress),
    unique("users_edu_mail_address_unique").on(table.eduMailAddress),
    index("users_role_idx").on(table.role),
    index("users_is_banned_idx").on(table.isBanned),
    check(
      "users_profile_completion_check",
      sql`(${table.username} is null and ${table.universityDepartmentId} is null) or (${table.username} is not null and ${table.universityDepartmentId} is not null)`,
    ),
  ],
);

export const emailVerificationTokens = pgTable(
  "email_verification_tokens",
  {
    emailVerificationTokenId: uuid("email_verification_token_id")
      .primaryKey()
      .defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.userId, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    unique("email_verification_tokens_token_hash_unique").on(table.tokenHash),
    index("email_verification_tokens_user_id_idx").on(table.userId),
    index("email_verification_tokens_expires_at_idx").on(table.expiresAt),
  ],
);

export const eduEmailVerificationTokens = pgTable(
  "edu_email_verification_tokens",
  {
    eduEmailVerificationTokenId: uuid("edu_email_verification_token_id")
      .primaryKey()
      .defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.userId, { onDelete: "cascade" }),
    eduMailAddress: varchar("edu_mail_address").notNull(),
    tokenHash: varchar("token_hash").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    unique("edu_email_verification_tokens_token_hash_unique").on(
      table.tokenHash,
    ),
    index("edu_email_verification_tokens_user_id_idx").on(table.userId),
    index("edu_email_verification_tokens_expires_at_idx").on(table.expiresAt),
  ],
);

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    passwordResetTokenId: uuid("password_reset_token_id")
      .primaryKey()
      .defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.userId, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    unique("password_reset_tokens_token_hash_unique").on(table.tokenHash),
    index("password_reset_tokens_user_id_idx").on(table.userId),
    index("password_reset_tokens_expires_at_idx").on(table.expiresAt),
  ],
);

export const webSessions = pgTable(
  "web_sessions",
  {
    sessionId: varchar("session_id").primaryKey(),
    userId: uuid("user_id").references(() => users.userId, {
      onDelete: "cascade",
    }),
    sessionData: jsonb("session_data").$type<SessionData>().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("web_sessions_user_id_idx").on(table.userId),
    index("web_sessions_expires_at_idx").on(table.expiresAt),
  ],
);

export const authRateLimitCounters = pgTable(
  "auth_rate_limit_counters",
  {
    bucket: varchar("bucket").notNull(),
    clientKeyHash: varchar("client_key_hash").notNull(),
    hitCount: integer("hit_count").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.bucket, table.clientKeyHash] }),
    index("auth_rate_limit_counters_expires_at_idx").on(table.expiresAt),
  ],
);

export type TagRatingRubric = {
  "1": string;
  "2": string;
  "3": string;
  "4": string;
  "5": string;
};

export const tags = pgTable("tags", {
  tagId: uuid("tag_id").primaryKey().defaultRandom(),
  name: varchar("name").notNull(),
  description: text("description").notNull(),
  longDescription: text("long_description").notNull().default(""),
  ratingRubric: jsonb("rating_rubric").$type<TagRatingRubric | null>(),
  isActive: boolean("is_active").notNull(),
  displayOrder: integer("display_order").notNull(),
});

export const universityReviews = pgTable(
  "university_reviews",
  {
    reviewId: uuid("review_id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.userId, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [unique("university_reviews_user_id_unique").on(table.userId)],
);

export const universityReviewRatings = pgTable(
  "university_review_ratings",
  {
    reviewId: uuid("review_id")
      .notNull()
      .references(() => universityReviews.reviewId, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.tagId),
    rating: smallint("rating").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.reviewId, table.tagId] }),
    check(
      "university_review_ratings_rating_check",
      sql`${table.rating} between 1 and 5`,
    ),
  ],
);

export const POST_STATUSES = [
  "pending",
  "published",
  "hidden",
  "rejected",
] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const posts = pgTable(
  "posts",
  {
    postId: uuid("post_id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.userId, { onDelete: "cascade" }),
    title: varchar("title", { length: 50 }),
    content: text("content").notNull(),
    sentiment: varchar("sentiment").notNull(),
    status: varchar("status").notNull().default("pending"),
    rejectionReason: text("rejection_reason"),
    publishedAt: timestamp("published_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("posts_user_id_idx").on(table.userId),
    index("posts_created_at_idx").on(table.createdAt),
    index("posts_status_idx").on(table.status),
    index("posts_published_at_idx").on(table.publishedAt),
    check(
      "posts_status_check",
      sql`${table.status} in ('pending', 'published', 'hidden', 'rejected')`,
    ),
  ],
);

export const postTags = pgTable(
  "post_tags",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.postId, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.tagId),
  },
  (table) => [
    primaryKey({ columns: [table.postId, table.tagId] }),
    index("post_tags_tag_id_idx").on(table.tagId),
  ],
);

export const postVotes = pgTable(
  "post_votes",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.postId, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.userId, { onDelete: "cascade" }),
    voteType: smallint("vote_type").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [primaryKey({ columns: [table.postId, table.userId] })],
);

export const reports = pgTable(
  "reports",
  {
    reportId: uuid("report_id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.postId, { onDelete: "cascade" }),
    reporterUserId: uuid("reporter_user_id")
      .notNull()
      .references(() => users.userId, { onDelete: "cascade" }),
    reason: varchar("reason").notNull(),
    description: text("description").notNull(),
    status: varchar("status").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    index("reports_post_id_idx").on(table.postId),
    index("reports_reporter_user_id_idx").on(table.reporterUserId),
    index("reports_status_idx").on(table.status),
  ],
);
