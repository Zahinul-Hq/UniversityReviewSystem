ALTER TABLE "users" ADD COLUMN "email_address" varchar NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "edu_mail_address" varchar;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "hashed_password" varchar NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "is_verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_username_unique" UNIQUE("username");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_email_address_unique" UNIQUE("email_address");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_edu_mail_address_unique" UNIQUE("edu_mail_address");