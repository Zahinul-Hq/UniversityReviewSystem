CREATE TABLE "edu_email_verification_tokens" (
	"edu_email_verification_token_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"edu_mail_address" varchar NOT NULL,
	"token_hash" varchar NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "edu_email_verification_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "edu_email_verification_tokens" ADD CONSTRAINT "edu_email_verification_tokens_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "edu_email_verification_tokens_user_id_idx" ON "edu_email_verification_tokens" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "edu_email_verification_tokens_expires_at_idx" ON "edu_email_verification_tokens" USING btree ("expires_at");
