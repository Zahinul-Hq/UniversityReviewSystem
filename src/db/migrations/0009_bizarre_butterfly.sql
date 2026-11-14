CREATE INDEX "post_tags_tag_id_idx" ON "post_tags" USING btree ("tag_id");--> statement-breakpoint
CREATE INDEX "posts_user_id_idx" ON "posts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "posts_created_at_idx" ON "posts" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "posts_status_idx" ON "posts" USING btree ("status");--> statement-breakpoint
CREATE INDEX "reports_post_id_idx" ON "reports" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "reports_reporter_user_id_idx" ON "reports" USING btree ("reporter_user_id");--> statement-breakpoint
CREATE INDEX "reports_status_idx" ON "reports" USING btree ("status");--> statement-breakpoint
INSERT INTO "tags" ("name", "description", "is_active", "display_order")
SELECT name, description, is_active, display_order
FROM (
  VALUES
    ('Academics', 'Curriculum, coursework quality, and examination standards', true, 1),
    ('Faculty', 'Teaching quality, mentorship, and professor accessibility', true, 2),
    ('Campus Life', 'Student clubs, campus events, community, and social atmosphere', true, 3),
    ('Facilities', 'Libraries, laboratories, computing resources, and campus infrastructure', true, 4),
    ('Career & Opportunities', 'Internships, job placement, alumni network, and industry connections', true, 5),
    ('Administration & Services', 'Registration, student affairs, administrative support, and responsiveness', true, 6),
    ('Cost & Tuition', 'Tuition value, scholarships, financial aid, and living expenses', true, 7)
) AS seed(name, description, is_active, display_order)
WHERE NOT EXISTS (SELECT 1 FROM "tags" LIMIT 1);