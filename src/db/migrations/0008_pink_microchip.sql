CREATE TABLE "auth_rate_limit_counters" (
	"bucket" varchar NOT NULL,
	"client_key_hash" varchar NOT NULL,
	"hit_count" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "auth_rate_limit_counters_bucket_client_key_hash_pk" PRIMARY KEY("bucket","client_key_hash")
);
--> statement-breakpoint
CREATE TABLE "web_sessions" (
	"session_id" varchar PRIMARY KEY NOT NULL,
	"session_data" jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "auth_rate_limit_counters_expires_at_idx" ON "auth_rate_limit_counters" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "web_sessions_expires_at_idx" ON "web_sessions" USING btree ("expires_at");