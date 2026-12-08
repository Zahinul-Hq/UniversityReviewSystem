ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_banned" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "ban_reason" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "banned_at" timestamp;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "users_is_banned_idx" ON "users" USING btree ("is_banned");--> statement-breakpoint
ALTER TABLE "web_sessions" ADD COLUMN IF NOT EXISTS "user_id" uuid;--> statement-breakpoint
UPDATE "web_sessions" AS ws
SET "user_id" = u."user_id"
FROM "users" AS u
WHERE ws."user_id" IS NULL
  AND (ws."session_data" -> 'user' ->> 'userId') = u."user_id"::text;--> statement-breakpoint
ALTER TABLE "web_sessions" DROP CONSTRAINT IF EXISTS "web_sessions_user_id_users_user_id_fk";--> statement-breakpoint
ALTER TABLE "web_sessions" ADD CONSTRAINT "web_sessions_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "web_sessions_user_id_idx" ON "web_sessions" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "university_reviews" DROP CONSTRAINT IF EXISTS "university_reviews_user_id_users_user_id_fk";--> statement-breakpoint
ALTER TABLE "university_reviews" ADD CONSTRAINT "university_reviews_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" DROP CONSTRAINT IF EXISTS "posts_user_id_users_user_id_fk";--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_tags" DROP CONSTRAINT IF EXISTS "post_tags_post_id_posts_post_id_fk";--> statement-breakpoint
ALTER TABLE "post_tags" ADD CONSTRAINT "post_tags_post_id_posts_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("post_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_votes" DROP CONSTRAINT IF EXISTS "post_votes_post_id_posts_post_id_fk";--> statement-breakpoint
ALTER TABLE "post_votes" ADD CONSTRAINT "post_votes_post_id_posts_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("post_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_votes" DROP CONSTRAINT IF EXISTS "post_votes_user_id_users_user_id_fk";--> statement-breakpoint
ALTER TABLE "post_votes" ADD CONSTRAINT "post_votes_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" DROP CONSTRAINT IF EXISTS "reports_post_id_posts_post_id_fk";--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_post_id_posts_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("post_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" DROP CONSTRAINT IF EXISTS "reports_reporter_user_id_users_user_id_fk";--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_user_id_users_user_id_fk" FOREIGN KEY ("reporter_user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;
