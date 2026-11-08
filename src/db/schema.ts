import {
  boolean,
  integer,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const universities = pgTable("university", {
  universityId: uuid("university_id").primaryKey().defaultRandom(),
  name: varchar("name").notNull(),
  shortName: varchar("short_name").notNull(),
});

export const departments = pgTable("department", {
  departmentId: uuid("department_id").primaryKey().defaultRandom(),
  name: varchar("name").notNull(),
  abbreviation: varchar("abbreviation").notNull(),
  departmentType: varchar("department_type").notNull(),
});

export const universityDepartments = pgTable("university_department", {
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
});

export const users = pgTable(
  "users",
  {
    userId: uuid("user_id").primaryKey().defaultRandom(),
    universityDepartmentId: uuid("university_department_id")
      .notNull()
      .references(() => universityDepartments.universityDepartmentId),
    username: varchar("username").notNull(),
    emailAddress: varchar("email_address").notNull(),
    eduMailAddress: varchar("edu_mail_address"),
    hashedPassword: varchar("hashed_password").notNull(),
    isVerified: boolean("is_verified").notNull().default(false),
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
  ],
);

export const tags = pgTable("tags", {
  tagId: uuid("tag_id").primaryKey().defaultRandom(),
  name: varchar("name").notNull(),
  description: text("description").notNull(),
  isActive: boolean("is_active").notNull(),
  displayOrder: integer("display_order").notNull(),
});

export const universityReviews = pgTable(
  "university_reviews",
  {
    reviewId: uuid("review_id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.userId),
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
      .references(() => universityReviews.reviewId),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.tagId),
    rating: smallint("rating").notNull(),
  },
  (table) => [primaryKey({ columns: [table.reviewId, table.tagId] })],
);

export const posts = pgTable("posts", {
  postId: uuid("post_id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.userId),
  content: text("content").notNull(),
  sentiment: varchar("sentiment").notNull(),
  status: varchar("status").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const postTags = pgTable(
  "post_tags",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.postId),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.tagId),
  },
  (table) => [primaryKey({ columns: [table.postId, table.tagId] })],
);

export const postVotes = pgTable(
  "post_votes",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.postId),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.userId),
    voteType: smallint("vote_type").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [primaryKey({ columns: [table.postId, table.userId] })],
);

export const reports = pgTable("reports", {
  reportId: uuid("report_id").primaryKey().defaultRandom(),
  postId: uuid("post_id")
    .notNull()
    .references(() => posts.postId),
  reporterUserId: uuid("reporter_user_id")
    .notNull()
    .references(() => users.userId),
  reason: varchar("reason").notNull(),
  description: text("description").notNull(),
  status: varchar("status").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type NewUniversity = typeof universities.$inferInsert;
export type NewDepartment = typeof departments.$inferInsert;
export type NewUniversityDepartment = typeof universityDepartments.$inferInsert;
export type NewUser = typeof users.$inferInsert;
export type NewTag = typeof tags.$inferInsert;
export type NewUniversityReview = typeof universityReviews.$inferInsert;
export type NewUniversityReviewRating =
  typeof universityReviewRatings.$inferInsert;
export type NewPost = typeof posts.$inferInsert;
export type NewPostTag = typeof postTags.$inferInsert;
export type NewPostVote = typeof postVotes.$inferInsert;
export type NewReport = typeof reports.$inferInsert;
