ALTER TABLE "university_review_ratings"
ADD CONSTRAINT "university_review_ratings_rating_check"
CHECK ("rating" BETWEEN 1 AND 5);
