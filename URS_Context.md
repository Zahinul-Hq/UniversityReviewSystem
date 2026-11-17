# University Review System — Product Context

**Purpose:** Context for future development and planning (including GitHub Copilot).  
**Current ERD reference:** `URS Diagram(1).pdf`, page 1.  
**Current implementation phase:** MVP1.  
**Future phase:** MVP2.

This document records the product's current scope and intended evolution. It deliberately does **not** prescribe a final MVP2 scoring formula, fixed weights, or a single implementation approach for unresolved decisions.

---

## 1. Product overview

The University Review System is a platform where students evaluate universities through two separate contribution mechanisms:

1. **Structured university reviews:** Verified students rate their own university across a set of evaluation parameters (called tags or categories).
2. **Community posts:** Authenticated users publish posts about their own university, choose a sentiment, and associate the post with one or more evaluation tags.

A community post is not a structured university review. They are separate activities and sources of information.

The product is planned in two stages:

- **MVP1:** Launch structured university reviews and community posting. Display structured review counts and averages. Collect community posts and votes, but do not use them to calculate university scores yet.
- **MVP2:** Introduce community-driven university scoring using structured reviews together with community posts and their endorsements.

The intention is to launch MVP2 after observing MVP1 usage and ensuring that there are enough structured reviews across universities. This is the current plan for reducing the cold-start problem. No numeric launch threshold has been decided.

## 2. Terminology

- **Authentication:** A user must have an account and be logged in to post or vote.
- **Primary email:** The user's main account email, used for authentication/account access.
- **University email:** An email used to verify the user's affiliation with their selected university. It may be the same address as the primary email.
- **Verified user:** An authenticated user who has successfully verified a university email belonging to the university selected in their profile.
- **Unverified user:** An authenticated user who has not completed university-email verification.
- **Department:** A reusable department definition, such as CSE, EEE, BBA, or Pharmacy.
- **UniversityDepartment:** A record associating one university with one department.
- **Tag/category:** These terms mean the same thing in this product. They are parameters such as Faculty, Infrastructure, Lab Facilities, Administration, etc. The final list is not fixed.
- **Structured university review:** One complete set of category ratings submitted by a verified user for their own university.
- **Community post:** A separate user-generated post with content, sentiment, and selected tags.
- **Endorsement:** A user's upvote or downvote on a community post.

## 3. Account, registration, and verification

### Authentication and email

- Users must sign up and log in before posting or voting. Guest posting/voting is not allowed.
- Users may authenticate using a personal email or a university email.
- A user may have a primary email and a separate university email; the same address may serve both purposes.
- A user may sign up using a personal email and add/verify a university email later.
- Using a personal email does not make a user university-verified.
- Authentication and university verification are separate concepts.
- The university email must correspond to the university selected in the user's profile.
- A separate `university_verified_at` field is not part of the intended design; the university-email record's verification timestamp can represent verification.
- The exact accepted-domain mapping and verification flow have not been finalized.

The current ERD does not yet show email attributes or an email table. The persistence details for primary email, university email, and authentication-provider identities must be reconciled with the current ERD during implementation without dropping the product requirements.

### University and department selection

During signup, a user must select one university and one department offered by that university. Both are required and cannot be changed through ordinary profile editing.

`University` and `Department` have a many-to-many relationship through `UniversityDepartment`. A department name can be reused across institutions: AUST-CSE and BRAC-CSE are separate university-department associations that reference the reusable CSE department definition.

A `User` references one `UniversityDepartment` record. This ensures the selected department is associated with the selected university.

### Public anonymity

Posts are intended to be anonymous in public-facing interfaces. The database retains the internal user relationship for ownership, eligibility, moderation, and abuse prevention. Public interfaces must not expose the author's identity.

### User capabilities

| Capability | Unverified user | Verified user |
|---|---:|---:|
| Sign up and log in | Yes | Yes |
| Create community posts | Yes | Yes |
| Upvote/downvote posts | Yes | Yes |
| Submit structured university review | No | Yes |
| Edit own structured university review | No | Yes |

---

## 4. University and department data model

### `universities`
- `university_id` — UUID, primary key
- `name` — VARCHAR
- `short_name` — VARCHAR

There is intentionally no `created_at` attribute on University.

### `departments`
- `department_id` — UUID, primary key
- `name` — VARCHAR
- `abbreviation` — VARCHAR
- `department_type` — VARCHAR

Department type is intended to distinguish classifications such as engineering and non-engineering. Exact allowed values are not finalized.

### `university_departments`
- `university_department_id` — UUID, primary key
- `university_id` — UUID, foreign key
- `department_id` — UUID, foreign key
- `is_active` — BOOLEAN

The pair `(university_id, department_id)` should be unique.

Relationships:
- One University can have many UniversityDepartment records.
- One Department can have many UniversityDepartment records.
- Each UniversityDepartment record connects one University with one Department.
- One User selects one UniversityDepartment record.

---

## 5. Tags / evaluation categories

The `Tag` table represents parameters used to measure universities. Tags and categories are the same concept.

Current ERD attributes for `tags`:
- `tag_id` — UUID, primary key
- `name` — VARCHAR
- `description` — TEXT
- `is_active` — BOOLEAN
- `display_order` — INTEGER

Examples under consideration, not a finalized list: Faculty, Infrastructure, Lab Facilities, Administration, Academic Environment.

The same Tag records are used for structured university review ratings and community post categorization.

If categories are added in the future, the product may ask existing reviewers to update their reviews to rate the new categories. The detailed lifecycle and handling of incomplete historical reviews remain to be designed.

---

## 6. MVP1 — current product scope

MVP1 is the first release. Its purpose is to launch the university review and community platform, collect structured reviews, and observe how users engage with the product.

### 6.1 Structured university reviews

- Only verified users can submit a structured university review.
- A user can review only the university selected in their profile.
- A user can submit at most one structured review.
- Every active evaluation tag/category must be rated before submission. Partial submissions are not allowed.
- The review is editable. Editing updates the existing review; it does not create another review.
- Each category rating is expected to be on a 1–5 scale.
- Faculty/teacher-specific reviews are not in the current scope.

Current ERD entities:

**`university_reviews`**
- `review_id` — UUID, primary key
- `user_id` — UUID, foreign key
- `created_at` — timestamp
- `updated_at` — timestamp

The university is derivable through `UniversityReview -> User -> UniversityDepartment -> University`. A unique constraint on `user_id` is needed to enforce one review per user.

**`university_review_ratings`**
- `review_id` — UUID, primary key and foreign key
- `tag_id` — UUID, primary key and foreign key
- `rating` — SMALLINT

The composite primary key is `(review_id, tag_id)`. Ratings should be constrained to 1–5. Before accepting a review, validate that every active category has exactly one rating. Review submission and editing should be atomic.

### 6.2 MVP1 rating display

For MVP1, the intended display is:
- Total number of structured reviews for a university.
- Average rating for each evaluation category.
- Overall average university rating.
- Review count alongside the average.

MVP1 scores are based on structured verified-user reviews only. Community posts and post votes do not affect university scores in MVP1.

Calculate averages from review/rating records rather than storing derived averages as source-of-truth columns in University. The exact treatment of category weights in the overall average is not finalized in this context; do not invent a weighting formula.

If a university has no structured reviews, communicate that there are no structured reviews rather than presenting an unsupported structured rating.

### 6.3 Community posts

Both verified and unverified authenticated users can create community posts.

- A post is about the author's registered university.
- The author's department can be derived through their User and UniversityDepartment relationship.
- Under the current design, Post does not store `university_id` or `department_id`; both are derivable through the author.
- A post contains text content and one sentiment: `positive`, `negative`, or `mixed`.
- A post uses between one and three tags/categories.
- The tags indicate which university evaluation parameters the post is about.
- Posts are separate from structured university reviews.
- Creating a post does not change university scores in MVP1.

Current ERD attributes for **`posts`**:
- `post_id` — UUID, primary key
- `user_id` — UUID, foreign key
- `content` — TEXT
- `sentiment` — VARCHAR
- `status` — VARCHAR
- `created_at` — timestamp
- `updated_at` — timestamp

Current ERD attributes for **`post_tags`**:
- `post_id` — UUID, primary key and foreign key
- `tag_id` — UUID, primary key and foreign key

The composite primary key is `(post_id, tag_id)`. Enforce the 1–3 tag rule.

### 6.4 Post voting

Voting is intended to be included in MVP1 so endorsement data can be collected before MVP2.

- Authenticated users can upvote or downvote posts.
- A user has one current vote per post and can change their vote.
- Vote values are expected to be `+1` (upvote) and `-1` (downvote).
- Store individual vote records, not just counters on a post.
- Votes do not affect university scores in MVP1.
- Whether users may vote on their own posts has not been decided.

Current ERD attributes for **`post_votes`**:
- `post_id` — UUID, part of composite primary key and foreign key
- `user_id` — UUID, part of composite primary key and foreign key
- `vote_type` — SMALLINT
- `created_at` — timestamp
- `updated_at` — timestamp

Composite primary key: `(post_id, user_id)`.

### 6.5 Reports

The current ERD includes a `reports` table:
- `report_id` — UUID, primary key
- `post_id` — UUID, foreign key
- `reporter_user_id` — UUID, foreign key
- `reason` — VARCHAR
- `description` — TEXT
- `status` — VARCHAR
- `created_at` — timestamp

The detailed moderation workflow and report status lifecycle have not been specified.

---

## 7. MVP2 — future community-driven university scoring

MVP2 is planned after MVP1 has launched and the team has observed real user activity and review coverage.

Before launching MVP2, the intention is to ensure there are enough structured reviews across universities. This is the current plan for addressing the cold-start concern. No numeric launch threshold or exact readiness criteria have been defined.

### 7.1 Intended scoring concept

MVP2 will use three connected sources/components:

1. **Structured verified-user reviews:** Provide the structured university evaluation and baseline evidence.
2. **Community posts:** Influence the specific categories/tags selected on each post. Sentiment indicates whether the post is positive, negative, or mixed.
3. **Post endorsements:** Upvotes and downvotes indicate how much other users agree with or endorse a post. The level of endorsement affects the post's influence.

Intended behavior:
- A newly created post should have a small minimum or baseline influence.
- As the post receives more supportive votes, its influence on the selected category/categories should increase.
- Votes affect the post's influence/weight; they are not a separate direct university rating.
- A negative post with strong endorsement should exert more negative influence on its selected categories.
- A negative post that receives substantial disagreement should have reduced negative influence.
- The post's selected tags determine which category scores it can affect.
- Category-level changes should contribute to the overall university evaluation.

The overall concept is that posts affect selected category scores, and category outcomes affect the university's overall evaluation.

### 7.2 Scoring formula is undecided

No final scoring formula or fixed weights have been chosen. Placeholder concepts such as structured-review contribution, post influence (previously called X), and endorsement/voting influence (previously called Y) are conceptual only.

Do not assume or hardcode:
- A fixed percentage split between structured reviews and community posts.
- A specific minimum or maximum post weight.
- A specific voting formula.
- A fixed cap on community influence.
- A particular treatment of mixed sentiment.
- A Bayesian prior or other cold-start formula.
- A particular category weighting scheme.

The scoring design will be decided separately through further planning. Keep the implementation extensible, but do not build speculative scoring abstractions in MVP1.

### 7.3 Cold-start and timing

A cold-start concern exists when a university has too few structured reviews to establish a useful baseline while community posts already exist.

The current plan is to launch MVP1, collect structured university reviews, observe review coverage across universities, and launch MVP2 when there are enough reviews across universities. This is a launch strategy, not a defined numeric threshold or algorithm. Do not introduce a default score, Bayesian prior, or other cold-start method without explicit approval.

### 7.4 Historical data

MVP2 is expected to use community posts and votes collected during MVP1, as well as posts and votes created after MVP2 launches.

Preserve:
- Post author relationship.
- Post content and sentiment.
- Post tags.
- Post creation/update timestamps.
- Current vote per user per post.
- Vote creation/update timestamps.
- Structured review and category-rating data.

Do not implement MVP2 scoring in MVP1.

---

## 8. Current database design from `URS Diagram(1).pdf`

The current ERD (page 1) contains these tables and attributes:

### `universities`
- `university_id` — UUID, PK
- `name` — VARCHAR
- `short_name` — VARCHAR

### `departments`
- `department_id` — UUID, PK
- `name` — VARCHAR
- `abbreviation` — VARCHAR
- `department_type` — VARCHAR

### `university_departments`
- `university_department_id` — UUID, PK
- `university_id` — UUID, FK
- `department_id` — UUID, FK
- `is_active` — BOOLEAN

### `users`
- `user_id` — UUID, PK
- `university_department_id` — UUID, FK
- `username` — VARCHAR
- `created_at` — timestamp
- `updated_at` — timestamp

### `university_reviews`
- `review_id` — UUID, PK
- `user_id` — UUID, FK
- `created_at` — timestamp
- `updated_at` — timestamp

### `tags`
- `tag_id` — UUID, PK
- `name` — VARCHAR
- `description` — TEXT
- `is_active` — BOOLEAN
- `display_order` — INTEGER

### `university_review_ratings`
- `review_id` — UUID, PK/FK
- `tag_id` — UUID, PK/FK
- `rating` — SMALLINT

### `posts`
- `post_id` — UUID, PK
- `user_id` — UUID, FK
- `content` — TEXT
- `sentiment` — VARCHAR
- `status` — VARCHAR
- `created_at` — timestamp
- `updated_at` — timestamp

### `post_tags`
- `post_id` — UUID, PK/FK
- `tag_id` — UUID, PK/FK

### `post_votes`
- `post_id` — UUID, PK/FK
- `user_id` — UUID, PK/FK
- `vote_type` — SMALLINT
- `created_at` — timestamp
- `updated_at` — timestamp

### `reports`
- `report_id` — UUID, PK
- `post_id` — UUID, FK
- `reporter_user_id` — UUID, FK
- `reason` — VARCHAR
- `description` — TEXT
- `status` — VARCHAR
- `created_at` — timestamp

### Relationships in the ERD

- University 1:N UniversityDepartment.
- Department 1:N UniversityDepartment.
- UniversityDepartment 1:N Users.
- User 1:N UniversityReviews, with the product rule of at most one review per user.
- UniversityReview 1:N UniversityReviewRatings.
- Tag 1:N UniversityReviewRatings.
- User 1:N Posts.
- Post 1:N PostTags.
- Tag 1:N PostTags.
- User 1:N PostVotes.
- Post 1:N PostVotes.
- User 1:N Reports.
- Post 1:N Reports.

The diagram does not show email fields or an email table, even though primary-email and university-email behavior is part of the product requirements. Reconcile this during implementation; do not silently discard the email requirements.

---

## 9. Engineering and data-integrity notes

- Use PostgreSQL.
- Use UUID primary keys in line with the current ERD.
- Use foreign keys and unique constraints to enforce relationships.
- Ensure `(university_id, department_id)` is unique in `university_departments`.
- Ensure a user references a valid university-department association.
- Ensure one structured review per user.
- Ensure every active tag is rated before review submission.
- Ensure rating values are in the range 1–5.
- Ensure posts have 1–3 tags.
- Ensure sentiment is one of `positive`, `negative`, or `mixed`.
- Ensure one vote per user per post.
- Ensure vote value is `+1` or `-1`.
- Use transactions for review creation and editing.
- Do not store derived averages as source-of-truth fields in MVP1.
- Do not store `department_id` or `university_id` in Posts under the current design; derive them through the author.
- Do not add `created_at` to University.
- Do not add a separate `university_verified_at` field.
- Do not add faculty, teacher, course, semester, or faculty-review entities.
- Do not implement MVP2 scoring in MVP1.

---

## 10. Open questions — do not silently decide

1. Final list of evaluation tags/categories.
2. Exact calculation of the overall structured university average.
3. Primary/secondary email persistence and authentication-provider integration.
4. Accepted university email domains and verification workflow.
5. Whether users can replace/change their university email.
6. Whether users can vote on their own posts.
7. Whether a vote can be removed or only changed.
8. Whether users can edit posts after publication, including sentiment and tags.
9. Report moderation workflow and valid report statuses.
10. Category changes and how old reviews are updated.
11. Whether structured review edits need audit history.
12. Exact allowed values for `department_type`.
13. MVP2 launch-readiness criteria for sufficient structured review coverage.
14. MVP2 scoring formula, post influence, vote influence, caps, and treatment of mixed sentiment.

---

## 11. Instructions for GitHub Copilot or other coding assistants

- Treat this document and the current ERD as the product context.
- Implement MVP1 only unless explicitly asked to work on MVP2.
- Understand MVP2 as future product intent; do not invent or hardcode its formula.
- Do not give a fixed scoring direction or weighting scheme for MVP2.
- Do not add faculty-review functionality.
- Do not let community posts or votes influence university scores in MVP1.
- Preserve posts, tags, votes, and structured review records so MVP2 can use them later.
- Do not invent product features, roles, workflows, or database entities without explaining why they are needed.
- Prefer simple, maintainable, normalized code.
- Explain significant architectural decisions and database migrations before applying them.
- If an implementation request conflicts with this context or the ERD, identify the conflict and ask which requirement should take precedence.
- Keep authentication separate from university verification.
- Keep structured university reviews separate from community posts.
- Preserve public anonymity while retaining internal user ownership.
- Ask about unresolved requirements rather than silently choosing defaults.

