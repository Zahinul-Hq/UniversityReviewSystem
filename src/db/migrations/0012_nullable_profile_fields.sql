ALTER TABLE "users" ALTER COLUMN "username" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "university_department_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_profile_completion_check" CHECK (("username" IS NULL AND "university_department_id" IS NULL) OR ("username" IS NOT NULL AND "university_department_id" IS NOT NULL));
