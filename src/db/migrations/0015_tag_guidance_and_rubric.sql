ALTER TABLE "tags" ADD COLUMN IF NOT EXISTS "long_description" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "tags" ADD COLUMN IF NOT EXISTS "rating_rubric" jsonb;--> statement-breakpoint
ALTER TABLE "university_review_ratings" DROP CONSTRAINT IF EXISTS "university_review_ratings_review_id_university_reviews_review_id_fk";--> statement-breakpoint
ALTER TABLE "university_review_ratings" ADD CONSTRAINT "university_review_ratings_review_id_university_reviews_review_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."university_reviews"("review_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
UPDATE "tags" SET "name" = 'Academics & Co-curricular' WHERE "name" = 'Academics' AND NOT EXISTS (SELECT 1 FROM "tags" WHERE "name" = 'Academics & Co-curricular');--> statement-breakpoint
UPDATE "tags" SET "name" = 'Campus Culture' WHERE "name" = 'Campus Life' AND NOT EXISTS (SELECT 1 FROM "tags" WHERE "name" = 'Campus Culture');--> statement-breakpoint
UPDATE "tags" SET "name" = 'Facilities & Services' WHERE "name" = 'Facilities' AND NOT EXISTS (SELECT 1 FROM "tags" WHERE "name" = 'Facilities & Services');--> statement-breakpoint
UPDATE "tags" SET "name" = 'Administration & Management' WHERE "name" = 'Administration & Services' AND NOT EXISTS (SELECT 1 FROM "tags" WHERE "name" = 'Administration & Management');--> statement-breakpoint
INSERT INTO "tags" ("name", "description", "long_description", "is_active", "display_order")
SELECT 'Extra-curricular', 'Student clubs, cultural fests, sports tournaments, debates, and volunteer activities.', '', true, 8
WHERE NOT EXISTS (SELECT 1 FROM "tags" WHERE "name" = 'Extra-curricular');--> statement-breakpoint
UPDATE "tags" SET
  "description" = 'Coursework rigor, syllabus relevance, lab work, and academic competitions.',
  "long_description" = 'Syllabus relevance | Lecture and lab balance | Fair grading and exams | Research and capstones | Seminars and hackathons || Non-academic clubs, sports, and cultural fests belong under Extra-curricular.',
  "rating_rubric" = '{"1":"Outdated syllabus, unfair exams, and almost no academic workshops or project support.","2":"Dated coursework and rote exams with minimal practical labs or academic events.","3":"Solid core curriculum and fair exams, though hands-on projects and seminars vary.","4":"Relevant syllabus, well-structured labs, fair assessments, and active academic competitions.","5":"Rigorous, up-to-date curriculum paired with strong research, labs, and co-curricular exposure."}'::jsonb
WHERE "name" = 'Academics & Co-curricular';--> statement-breakpoint
UPDATE "tags" SET
  "description" = 'Teaching clarity, subject mastery, mentorship, and professor approachability.',
  "long_description" = 'Clear concept explanations | Subject mastery | Approachability after class | Office hours and thesis advising | Constructive assignment feedback || Administrative staff and registrar offices belong under Administration & Management.',
  "rating_rubric" = '{"1":"Disengaged teaching, unapproachable outside class, and little useful academic guidance.","2":"Inconsistent instruction where helpful mentorship depends on luck with a few lecturers.","3":"Competent lectures overall, though availability and mentorship vary across instructors.","4":"Clear, prepared teaching from approachable faculty who offer timely feedback and advice.","5":"Dedicated mentors who teach with clarity, stay accessible, and invest in student growth."}'::jsonb
WHERE "name" = 'Faculty';--> statement-breakpoint
UPDATE "tags" SET
  "description" = 'Everyday social atmosphere, peer support, inclusivity, and safety on campus.',
  "long_description" = 'Peer collaboration vs pressure | Mutual respect and inclusivity | Campus safety | Freedom from ragging or harassment | Everyday community warmth || Organized clubs, fests, and tournaments belong under Extra-curricular.',
  "rating_rubric" = '{"1":"Toxic, unsafe, or exclusionary environment where students feel isolated or unsupported.","2":"Cliquish or overly stressful atmosphere with weak sense of community or mutual support.","3":"Generally respectful day-to-day environment, though community bonding feels average.","4":"Welcoming, safe, and collaborative peer culture where students support one another.","5":"Inclusive, vibrant, and safe campus community with strong camaraderie and mutual respect."}'::jsonb
WHERE "name" = 'Campus Culture';--> statement-breakpoint
UPDATE "tags" SET
  "description" = 'Libraries, labs, Wi-Fi, classrooms, transport, cafeteria, and health support.',
  "long_description" = 'Lab equipment and maintenance | Library and study spaces | Campus-wide Wi-Fi | Classrooms and cafeteria hygiene | Transport, housing, and medical care',
  "rating_rubric" = '{"1":"Broken or overcrowded labs, unreliable Wi-Fi, and neglected basic student facilities.","2":"Aging classrooms and equipment with frequent bottlenecks in Wi-Fi, labs, or dining.","3":"Functional classrooms, library, and labs that cover basics despite peak-hour crowding.","4":"Well-maintained labs, reliable Wi-Fi, comfortable study spaces, and dependable services.","5":"Modern, well-equipped labs, spacious libraries, fast Wi-Fi, and responsive campus utilities."}'::jsonb
WHERE "name" = 'Facilities & Services';--> statement-breakpoint
UPDATE "tags" SET
  "description" = 'Internships, job placement support, alumni network, and industry links.',
  "long_description" = 'Internship pipelines | On-campus recruitment drives | Career counseling and CV prep | Industry partnerships | Reachable alumni network',
  "rating_rubric" = '{"1":"Virtually no career guidance, campus recruiting, or structured internship connections.","2":"Weak placement cell; students mostly hunt for internships and jobs on their own.","3":"Occasional job fairs and alumni talks, though career support differs by department.","4":"Active career office, regular recruiter visits, and a helpful alumni network.","5":"Strong employer pipeline, structured internship placement, and an engaged alumni network."}'::jsonb
WHERE "name" IN ('Career & Opportunities', 'Career Opportunities');--> statement-breakpoint
UPDATE "tags" SET
  "description" = 'Course registration, exam scheduling, student affairs, and office responsiveness.',
  "long_description" = 'Smooth course registration | On-time academic calendars and results | Clear official notices | Transcript and certificate speed | Respectful student-affairs support',
  "rating_rubric" = '{"1":"Chaotic registration, chronic delays, bureaucratic runarounds, and unresponsive offices.","2":"Slow paperwork, sudden schedule changes, and frustrating follow-ups for basic requests.","3":"Routine registration and records work acceptably, though special requests move slowly.","4":"Organized schedules, smooth registration, clear notices, and helpful administrative staff.","5":"Transparent, timely, student-friendly administration that resolves issues without friction."}'::jsonb
WHERE "name" = 'Administration & Management';--> statement-breakpoint
UPDATE "tags" SET
  "description" = 'Tuition fairness, fee transparency, scholarships, financial aid, and value.',
  "long_description" = 'Educational return for tuition | Predictable fees without surprise hikes | Merit scholarships | Need-based financial waivers | Flexible installment options',
  "rating_rubric" = '{"1":"Overpriced for what is delivered, unpredictable fee hikes, and scarce financial aid.","2":"High tuition relative to campus quality, with limited waivers or scholarship access.","3":"Reasonable fees for the market, with standard merit or need-based aid options.","4":"Good educational return for the cost, clear fee structure, and accessible scholarships.","5":"Outstanding value for money backed by transparent fees and generous scholarships or aid."}'::jsonb
WHERE "name" = 'Cost & Tuition';--> statement-breakpoint
UPDATE "tags" SET
  "description" = 'Student clubs, cultural fests, sports tournaments, debates, and volunteer activities.',
  "long_description" = 'Cultural, debate, and hobby clubs | Sports facilities and tournaments | Campus festivals and concerts | Volunteering and social initiatives | Club budgets and auditorium access || Degree-linked lab or engineering competitions belong under Academics & Co-curricular.',
  "rating_rubric" = '{"1":"Almost no active clubs, sports facilities, cultural events, or funding for student activities.","2":"Few active clubs or events, with minimal institutional space, budget, or encouragement.","3":"Several active clubs and annual events, though space, schedules, or funding feel tight.","4":"Lively club ecosystem, regular cultural and sports events, and solid institutional backing.","5":"Thriving clubs, major fests, competitive sports, and strong support for student leadership."}'::jsonb
WHERE "name" = 'Extra-curricular';
