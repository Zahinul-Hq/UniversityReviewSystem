# University Review System (URS) — Full Backend & Architectural Context

This document provides a comprehensive, end-to-end technical breakdown of the **University Review System (UniOpinion)** backend implementation. It covers the system architecture, database design, modular structure, API contracts, core algorithms, security mechanisms, and data lifecycle flows.

---

## 1. High-Level Architecture & Overview

The **University Review System** is an anonymous, community-driven academic review platform built using Node.js, TypeScript, Express.js, and PostgreSQL with Drizzle ORM. The platform allows verified students and community members to evaluate universities through two complementary mechanisms:
1. **Structured University Reviews:** Verified students rate their enrolled university across predefined institutional categories (e.g., Faculty, Infrastructure, Labs, Administration) on a 1–5 scale.
2. **Community Posts & Endorsements:** Authenticated users publish posts with sentiment tagging (`positive`, `neutral`, `negative`) and up to 5 category tags. Other students endorse or challenge these posts through upvotes and downvotes.
3. **Dynamic Scoring Engine:** A mathematical reputation and scoring engine synthesizes formal structured reviews with community post sentiments and vote consensus (giving 2× weight to verified student votes) to compute realistic, tamper-resistant category and overall university ratings.

### Technology Stack

| Layer | Technology | Details |
|---|---|---|
| **Runtime & Language** | Node.js (v20+ ES Modules), TypeScript | Strict type safety, clean ES module imports (`.js` extensions) |
| **Web Framework** | Express.js 5 (`createApp()` in `src/app.ts`) | Modular routers, centralized error handling, custom middleware |
| **Database & ORM** | PostgreSQL 16+, Drizzle ORM (`drizzle-orm`, `drizzle-kit`) | Parameterized queries, relational schemas, strict constraints |
| **Session Management** | `express-session` + Custom `PostgresSessionStore` | Stateful sessions stored in PostgreSQL `web_sessions` table |
| **Security & Cryptography** | Argon2id (`argon2`), Node.js `crypto` (SHA-256) | Memory-hard password hashing, hashed verification tokens |
| **Rate Limiting** | Custom DB-backed Fixed Window Rate Limiter | Stored in PostgreSQL `auth_rate_limit_counters` table |
| **Email Service** | Resend REST API Client | Tokenized email verification delivery |
| **Test Suite** | Vitest (`vitest --run`) | Unit and service integration test suites |

```
                              ┌─────────────────────────────────────────────────────────┐
                              │                    Client (Browser / UI)                │
                              └────────────────────────────┬────────────────────────────┘
                                                           │ HTTP / JSON
                                                           ▼
                              ┌─────────────────────────────────────────────────────────┐
                              │                 Express Application (src/app.ts)        │
                              │  - Logging & Metrics Middleware                         │
                              │  - JSON / URL-encoded Parsers                           │
                              │  - PostgresSessionStore (Cookie: connect.sid)           │
                              └─────────────┬─────────────────────────────┬─────────────┘
                                            │                             │
                     ┌──────────────────────┴───────┐             ┌───────┴──────────────────────┐
                     ▼                              ▼             ▼                              ▼
             /api/auth Router             /api/posts Router   /api/reviews Router       /api/scores Router
             - Registration               - List / Detail     - User Reviews            - Tag Aggregation
             - Email Verification         - Create / Delete   - University Summaries    - Weighted Formula
             - Login / Logout             - Reports           - Tag Averages            - Consensus Multiplier
             - Session Inspection         /api/votes Router                             /api/admin Router
                                          - Upvote / Downvote                           - Moderation & Metrics
                     │                              │             │                              │
                     └──────────────────────┬───────┴─────────────┴──────────────────────────────┘
                                            │
                                            ▼
                              ┌─────────────────────────────────────────────────────────┐
                              │             Service Layer & Business Rules              │
                              │  (AuthService, PostsService, VotesService,              │
                              │   UserReviewService, ScoreSystemService, AdminService)  │
                              └────────────────────────────┬────────────────────────────┘
                                                           │
                                                           ▼
                              ┌─────────────────────────────────────────────────────────┐
                              │           Query Layer (src/db/queries/*.ts)             │
                              │  (authQueries, postsQueries, votesQueries,              │
                              │   reviewQueries, scoreSystemQueries, adminQueries)      │
                              └────────────────────────────┬────────────────────────────┘
                                                           │ SQL (Drizzle ORM)
                                                           ▼
                              ┌─────────────────────────────────────────────────────────┐
                              │                  PostgreSQL Database                    │
                              │  - universities, departments, university_departments    │
                              │  - users, email_verification_tokens, web_sessions       │
                              │  - tags, university_reviews, university_review_ratings   │
                              │  - posts, post_tags, post_votes, reports, rate_limits   │
                              └─────────────────────────────────────────────────────────┘
```

---

## 2. Database Schema & Data Models (`src/db/schema.ts`)

The database is fully normalized in PostgreSQL and modeled with Drizzle ORM.

### 2.1 Academic Institution Hierarchy
* **`universities`**:
  * `university_id` (UUID, PK) — Unique university ID (`defaultRandom()`).
  * `name` (VARCHAR, NOT NULL) — Official institution name.
  * `short_name` (VARCHAR, NOT NULL) — Abbreviation (e.g., "AUST", "BRACU", "DU").
* **`departments`**:
  * `department_id` (UUID, PK) — Reusable department entity (e.g., CSE, EEE, BBA).
  * `name` (VARCHAR, NOT NULL) — Department title.
  * `abbreviation` (VARCHAR, NOT NULL) — Short code.
  * `department_type` (VARCHAR, NOT NULL) — Classification (e.g., "engineering", "business").
* **`university_departments`**:
  * `university_department_id` (UUID, PK) — Junction table connecting a university to its active departments.
  * `university_id` (UUID, FK -> `universities.university_id`, NOT NULL).
  * `department_id` (UUID, FK -> `departments.department_id`, NOT NULL).
  * `is_active` (BOOLEAN, NOT NULL) — Soft enablement flag.

### 2.2 Users, Authentication, and Sessions
* **`users`**:
  * `user_id` (UUID, PK).
  * `university_department_id` (UUID, FK -> `university_departments.university_department_id`, NOT NULL).
  * `username` (VARCHAR, UNIQUE, NOT NULL).
  * `email_address` (VARCHAR, UNIQUE, NOT NULL) — Primary personal/account email.
  * `edu_mail_address` (VARCHAR, UNIQUE, NULLABLE) — Optional institutional email for student verification.
  * `hashed_password` (VARCHAR, NOT NULL) — Argon2id password hash.
  * `email_verified_at` (TIMESTAMP, NULLABLE) — Timestamp when primary signup email was confirmed.
  * `is_verified` (BOOLEAN, DEFAULT FALSE) — **Student Affiliation Verification status**. When `true`, user has proved active enrollment in their selected university.
  * `role` (VARCHAR, DEFAULT 'user', INDEX) — Role-based access control (`user` vs `admin`).
  * `created_at`, `updated_at` (TIMESTAMP).
* **`email_verification_tokens`**:
  * `email_verification_token_id` (UUID, PK).
  * `user_id` (UUID, FK -> `users.userId` ON DELETE CASCADE).
  * `token_hash` (VARCHAR, UNIQUE, NOT NULL) — SHA-256 digest of the random verification secret.
  * `expires_at` (TIMESTAMP, NOT NULL) — 24-hour expiration window.
* **`web_sessions`**:
  * `session_id` (VARCHAR, PK) — Express session identifier.
  * `session_data` (JSONB, NOT NULL) — Serialized session payload (`userId`, `cookie`).
  * `expires_at` (TIMESTAMPTZ, INDEX) — Timestamp for lazy and background session purging.
* **`auth_rate_limit_counters`**:
  * Composite PK: `[bucket, client_key_hash]` (VARCHAR).
  * `hit_count` (INTEGER, NOT NULL) — Current attempts within the window.
  * `expires_at` (TIMESTAMPTZ, INDEX) — Expiration timestamp for fixed-window rate limiting.

### 2.3 Evaluation Tags & Structured Reviews
* **`tags`**:
  * `tag_id` (UUID, PK).
  * `name` (VARCHAR, NOT NULL) — Category name (e.g., "Faculty", "Infrastructure", "Administration").
  * `description` (TEXT, NOT NULL) — Contextual rubric for evaluation.
  * `is_active` (BOOLEAN, NOT NULL) — Controls whether users can submit ratings/posts for this tag.
  * `display_order` (INTEGER, NOT NULL) — UI sorting priority.
* **`university_reviews`**:
  * `review_id` (UUID, PK).
  * `user_id` (UUID, FK -> `users.user_id`, UNIQUE) — **Enforces strict 1-review-per-verified-student invariant**.
  * `created_at`, `updated_at` (TIMESTAMP).
* **`university_review_ratings`**:
  * Composite PK: `[review_id, tag_id]`.
  * `review_id` (UUID, FK -> `university_reviews.review_id`).
  * `tag_id` (UUID, FK -> `tags.tag_id`).
  * `rating` (SMALLINT, NOT NULL) — CHECK constraint: `rating BETWEEN 1 AND 5`.

### 2.4 Community Posts, Voting, and Moderation
* **`posts`**:
  * `post_id` (UUID, PK).
  * `user_id` (UUID, FK -> `users.user_id`) — Internal author relationship (anonymized in public responses).
  * `content` (TEXT, NOT NULL) — 10 to 2000 characters.
  * `sentiment` (VARCHAR, NOT NULL) — `'positive'`, `'neutral'`, or `'negative'`.
  * `status` (VARCHAR, NOT NULL, INDEX) — `'published'` or `'hidden'`.
  * `created_at` (INDEX), `updated_at` (TIMESTAMP).
* **`post_tags`**:
  * Composite PK: `[post_id, tag_id]`. Links up to 5 categories per post.
* **`post_votes`**:
  * Composite PK: `[post_id, user_id]`.
  * `vote_type` (SMALLINT, NOT NULL) — `1` (agree/upvote), `-1` (disagree/downvote).
* **`reports`**:
  * `report_id` (UUID, PK).
  * `post_id` (UUID, FK -> `posts.post_id`).
  * `reporter_user_id` (UUID, FK -> `users.user_id`).
  * `reason` (VARCHAR, 3–100 chars), `description` (TEXT, max 500 chars).
  * `status` (VARCHAR, INDEX) — `'pending'`, `'reviewed'`, `'dismissed'`, `'actioned'`.

---

## 3. Core Modules & Backend Implementation

The application adheres to clean separation of concerns:
```
Routes (HTTP routing & middleware)
   └── Handler (Request validation, status mapping, response formatting)
         └── Service (Domain logic, authorization rules, invariants)
               └── Queries (Drizzle ORM SQL queries & DB transactions)
```

### 3.1 Authentication Module (`src/modules/auth/`)
Handles user onboarding, credential verification, session lifecycle, and role assignment. Organized into dedicated `login/` and `signup/` sub-modules following the same pattern as `src/modules/reviews/`.

* **Key Components:**
  * **Login Sub-module (`src/modules/auth/login/`):**
    * `login.routes.ts` & `login.handler.ts`: Mounts endpoints for `/login` (rate-limited: 10 attempts / 15 min), `/logout`, and `/me`.
    * `login.service.ts` (`LoginService`): Validates identifier and password against Argon2 hash. Rejects login if `email_verified_at` is null (`403 Forbidden`). Promotes user role to `admin` if email matches `ADMIN_EMAILS` or username is admin.
  * **Signup Sub-module (`src/modules/auth/signup/`):**
    * `signup.routes.ts` & `signup.handler.ts`: Mounts endpoints for `/university-departments`, `/register` (rate-limited: 5 attempts / hour), `/verify-email` (10 attempts / 15 min), and `/resend-email-verification` (3 attempts / hour).
    * `signup.service.ts` (`SignupService`): Validates registration inputs, checks duplicate users, hashes passwords with Argon2id, generates 32-byte cryptographic verification tokens, handles email verification via SHA-256 token hashing, and sends verification emails.
  * `auth.routes.ts`: Root auth router mounting `signupRouter` and `loginRouter` under `/api/auth`.
  * `auth.service.ts`: Composed facade orchestrating `LoginService` and `SignupService` for backward compatibility.
  * `auth.session.ts`: Middleware functions `requireAuth` (verifies active session) and `requireAdmin` (verifies `role === 'admin'`).
  * `auth.rate-limit.ts`: Fixed-window database-backed rate limiter helper.
  * `auth.mailer.ts`: Resend client wrapper for transactional verification emails.

### 3.2 Posts Module (`src/modules/posts/`)
Implements anonymous student community discussions.

* **Key Features & Invariants:**
  * **Public Anonymity:** Public endpoints (`GET /api/posts`, `GET /api/posts/:postId`) return university name, department abbreviation, and `authorVerified: boolean`. The author's `username`, `emailAddress`, and `userId` are never leaked.
  * **Session Context:** If the requester is logged in, the response dynamically populates `isAuthor: boolean` and `userVote: 1 | -1 | null`.
  * **Affiliation Binding:** Posts are strictly bound to the author's enrolled university and department.
  * **Tagging:** Authors can attach 1 to 5 active tags (`post_tags`).
  * **Author Deletion:** Only the author can delete their post (`DELETE /api/posts/:postId`).
  * **Reporting Pipeline:** Users can report posts with structured reasons. Self-reporting is prevented (`400 Bad Request`), and duplicate pending reports are blocked (`409 Conflict`).

### 3.3 Voting Module (`src/modules/votes/`)
Manages community endorsements and challenges on posts.

* **Key Mechanics:**
  * Endpoint: `POST /api/posts/:postId/vote` with body `{ voteType: 1 | -1 | 0 }`.
  * `1` = Upvote / Agree, `-1` = Downvote / Disagree, `0` = Neutralize / Remove vote.
  * **Invariants:**
    * User must have a verified primary email.
    * Authors cannot vote on their own posts (`400 Bad Request`).
    * Uses `onConflictDoUpdate` on composite PK `(post_id, user_id)`. If `voteType === 0`, the vote row is deleted.
  * Rate-limited to 60 votes/minute per client.

### 3.4 Structured Reviews Module (`src/modules/reviews/`)
Manages formal institutional multi-parameter evaluations.

* **User Reviews Sub-module (`src/modules/reviews/user-reviews/`):**
  * Submitting a review requires:
    1. Active session.
    2. Student university affiliation verification (`users.is_verified === true`).
    3. User must not have reviewed previously (`hasUserReviewed()` check and DB unique constraint).
    4. Must submit a rating (1 to 5) for **every currently active tag**.
  * Executes atomically inside a database transaction inserting into `university_reviews` and batch-inserting into `university_review_ratings`.
* **University Reviews Sub-module (`src/modules/reviews/university-reviews/`):**
  * `GET /api/reviews/universities`: Lists all universities with review counts and overall averages.
  * `GET /api/reviews/universities/:universityId`: Returns category-by-category tag averages.

### 3.5 Dynamic Score System (`src/modules/scoreSystem/`)
The scoring engine combines formal structured ratings and organic community posts to generate fair, dynamic university ratings.

* **Algorithm & Formulas (`ScoreSystemService`):**
  1. **Cold-Start Review Gating:**
     * Community posts are ignored for a tag until the tag reaches a minimum threshold of verified structured reviews (`MIN_VERIFIED_REVIEWS_FOR_POSTS = 1`).
  2. **Verified Student Vote Weighting:**
     * Votes by verified university students carry double weight:
       $$\text{netVotes} = (\text{agree}_{\text{unverified}} + 2 \cdot \text{agree}_{\text{verified}}) - (\text{disagree}_{\text{unverified}} + 2 \cdot \text{disagree}_{\text{verified}})$$
  3. **Discredit Decay & Fade Factor:**
     * When $\text{netVotes} < 0$, a post has failed community consensus. A fade factor scales down its influence:
       $$\text{fadeFactor} = 1 - \frac{\min(-\text{netVotes}, 50)}{50}$$
  4. **Agreement Score & Post Weight:**
     * Net agreement advances up to a full-effect ceiling ($\text{FULL\_EFFECT\_NET\_VOTES} = 50$):
       $$\text{agreementProgress} = \frac{\min(\max(\text{netVotes}, 0), 50)}{50}$$
       $$\text{postWeight} = \max\left(1, \frac{\max(\text{netVotes}, 0)}{50}\right)$$
  5. **Sentiment Rating Shift:**
     * Starting impact is higher if the author is verified ($\text{initialScore} = 0.10$ vs $0.05$):
       * **Positive Sentiment:**
         $$\text{startRating} = \text{clamp}(\text{avgRating} \cdot (1 + \text{initialScore} \cdot \text{fadeFactor}), 1, 5)$$
         $$\text{postRating} = \text{startRating} + (5 - \text{startRating}) \cdot \text{agreementProgress}$$
       * **Negative Sentiment:**
         $$\text{startRating} = \text{clamp}(\text{avgRating} \cdot (1 - \text{initialScore} \cdot \text{fadeFactor}), 1, 5)$$
         $$\text{postRating} = \text{startRating} - (\text{startRating} - 1) \cdot \text{agreementProgress}$$
  6. **Tag & Institution Aggregation:**
     * Blends structured review sum and weighted post ratings:
       $$\text{FinalTagScore} = \frac{\text{ReviewSum} + \sum (\text{postRating} \cdot \text{postWeight})}{\text{ReviewCount} + \sum \text{postWeight}}$$
     * Overall university rating is the unweighted arithmetic mean of all rated tag scores.

### 3.6 Administration Module (`src/modules/admin/`)
Guarded by `requireAdmin` middleware. Provides moderation, user verification, and master data management.

* **Capabilities:**
  * **Dashboard Metrics:** Real-time totals for users, verified students, reviews, posts, pending reports, universities, departments, and tags.
  * **Report Queue:** Lists user reports; allows updating report status (`reviewed`, `dismissed`, `actioned`).
  * **Post Moderation:** Toggle post visibility (`published` vs `hidden`) or hard-delete a post and its tags/votes atomically.
  * **Student Verification:** Toggle `users.is_verified` to grant or revoke structured reviewing privileges.
  * **Role Management:** Promote/demote users (`user` <-> `admin`) with protection against self-demotion.
  * **Master Data CRUD:** Create and edit universities, departments, and evaluation tags.

---

## 4. Complete API Reference

### 4.1 Authentication (`/api/auth`)
| Method | Path | Access | Request Body / Query | Description |
|---|---|---|---|---|
| `GET` | `/university-departments` | Public | None | List active universities and their departments |
| `POST` | `/register` | Public | `{ username, emailAddress, password, universityDepartmentId }` | Register account & trigger verification email |
| `POST` | `/verify-email` | Public | `{ token }` | Validate primary email token |
| `POST` | `/resend-email-verification` | Public | `{ emailAddress }` | Resend verification email |
| `POST` | `/login` | Public | `{ identifier, password }` | Authenticate and create session |
| `POST` | `/logout` | Authenticated | None | Destroy session and clear cookie |
| `GET` | `/me` | Authenticated | None | Get authenticated user profile & permissions |

### 4.2 Posts & Votes (`/api/posts`)
| Method | Path | Access | Request Body / Query | Description |
|---|---|---|---|---|
| `GET` | `/tags` | Public | None | List active review tags |
| `GET` | `/` | Public | `?page=&limit=&universityId=&departmentId=&tagId=&sentiment=&sort=` | Paginated anonymous post feed |
| `GET` | `/:postId` | Public | None | Get single post details and current user vote |
| `POST` | `/` | Auth (Verified Email) | `{ content, sentiment, tagIds }` | Create new post |
| `DELETE`| `/:postId` | Auth (Author Only) | None | Delete post |
| `POST` | `/:postId/vote` | Auth (Verified Email) | `{ voteType: 1 \| -1 \| 0 }` | Cast or clear endorsement vote |
| `POST` | `/:postId/report` | Authenticated | `{ reason, description }` | Submit report against post |

### 4.3 Structured Reviews (`/api/reviews`)
| Method | Path | Access | Request Body / Query | Description |
|---|---|---|---|---|
| `GET` | `/tags` | Public | None | List active review criteria tags |
| `GET` | `/me` | Authenticated | None | Check if current user has already reviewed |
| `POST` | `/` | Auth (Verified Student) | `[{ tagId, rating: 1-5 }]` | Submit full university review |
| `GET` | `/universities` | Public | None | List universities with review summaries |
| `GET` | `/universities/:universityId` | Public | None | Category averages for a specific university |

### 4.4 Scoring Engine (`/api/scores`)
| Method | Path | Access | Request Body / Query | Description |
|---|---|---|---|---|
| `GET` | `/:universityId` | Public | None | Full score summary (overall score + tag breakdown) |
| `GET` | `/universities/:universityId` | Public | None | Alias for university score summary |

### 4.5 Administration (`/api/admin`)
| Method | Path | Access | Request Body / Query | Description |
|---|---|---|---|---|
| `GET` | `/metrics` | Admin | None | System dashboard metrics |
| `GET` | `/reports` | Admin | `?status=&page=&limit=` | Filter and inspect reports queue |
| `PATCH`| `/reports/:reportId` | Admin | `{ status }` | Update report status |
| `GET` | `/posts` | Admin | `?status=&sentiment=&search=&page=&limit=` | Manage student posts |
| `PATCH`| `/posts/:postId/status` | Admin | `{ status: "published" \| "hidden" }` | Moderate post visibility |
| `DELETE`| `/posts/:postId` | Admin | None | Permanently delete post |
| `GET` | `/users` | Admin | `?search=&isVerified=&role=&page=&limit=` | User directory |
| `PATCH`| `/users/:userId/verification` | Admin | `{ isVerified: boolean }` | Verify student affiliation |
| `PATCH`| `/users/:userId/role` | Admin | `{ role: "user" \| "admin" }` | Promote or demote user |
| `GET` | `/universities` | Admin | None | List all universities |
| `POST` | `/universities` | Admin | `{ name, shortName }` | Create university |
| `PATCH`| `/universities/:universityId` | Admin | `{ name?, shortName? }` | Update university |
| `GET` | `/departments` | Admin | None | List all departments |
| `POST` | `/departments` | Admin | `{ name, abbreviation, departmentType }` | Create department |
| `PATCH`| `/departments/:departmentId` | Admin | `{ name?, abbreviation?, departmentType? }`| Update department |
| `GET` | `/tags` | Admin | None | List all review tags |
| `POST` | `/tags` | Admin | `{ name, description, displayOrder, isActive? }` | Create tag |
| `PATCH`| `/tags/:tagId` | Admin | `{ name?, description?, displayOrder?, isActive? }` | Update tag |

---

## 5. End-to-End User & Data Lifecycles

### 5.1 Student Registration & Onboarding Lifecycle
1. **User Registers:** Submits username, primary email, password, and selects a `universityDepartmentId`.
2. **Account Created:** Password hashed using Argon2id; user inserted with `email_verified_at = NULL` and `is_verified = FALSE`.
3. **Token Issued:** Cryptographic random token created; SHA-256 hash stored in `email_verification_tokens`. Verification email dispatched.
4. **Email Confirmed:** User clicks link. System validates token hash, marks `email_verified_at = NOW()`, and deletes the token.
5. **University Verification:** Administrator reviews student affiliation credentials and updates `users.is_verified = TRUE` via `PATCH /api/admin/users/:userId/verification`.

### 5.2 Structured Review Lifecycle
1. User logs in (session established in `web_sessions`).
2. User navigates to review page. Front-end calls `GET /api/reviews/me` to check if a review exists.
3. User submits ratings (1–5) for all active tags.
4. `UserReviewService` confirms `is_verified === true` and verifies no previous review exists.
5. Database transaction commits records to `university_reviews` and `university_review_ratings`.

### 5.3 Community Discussion & Dynamic Scoring Lifecycle
1. Authenticated student with verified primary email creates a post (`positive`, `neutral`, or `negative`) with up to 5 category tags.
2. Post is published anonymously (linked internally to user, but author details scrubbed on retrieval).
3. Peers read and vote on the post:
   * Verified student upvotes carry 2× weight.
   * Unverified user votes carry 1× weight.
4. When `GET /api/scores/:universityId` is called:
   * Query pulls all structured reviews and calculates baseline tag sums and counts.
   * Query aggregates all published posts and tally net votes by verified vs unverified users.
   * The scoring engine applies fade factors to downvoted posts and agreement progress to endorsed posts.
   * The blended tag scores and overall institutional average are calculated and returned.
5. If a post violates rules, users report it. Admins inspect reports on `/api/admin/reports` and hide or delete offensive content.

---

## 6. Directory Structure Overview

```
Chirpy/
├── src/
│   ├── api/
│   │   ├── errors.ts                  # Centralized HTTP error hierarchy
│   │   ├── middleware.ts              # Global error handler and logging
│   │   └── postgres-session-store.ts  # Custom express-session store for PostgreSQL
│   ├── config.ts                      # Centralized configuration & environment loader
│   ├── app.ts                         # Express application factory and route mounting
│   ├── index.ts                       # Server bootstrap and port listener
│   ├── db/
│   │   ├── index.ts                   # Postgres client connection & Drizzle instance
│   │   ├── schema.ts                  # Drizzle ORM PostgreSQL schema definition
│   │   ├── migrations/                # Drizzle-generated SQL migrations
│   │   └── queries/                   # Database query repositories
│   │       ├── admin.queries.ts
│   │       ├── auth.queries.ts
│   │       ├── posts.queries.ts
│   │       ├── reviews.queries.ts
│   │       ├── scoreSystem.queries.ts
│   │       └── votes.queries.ts
│   ├── modules/
│   │   ├── admin/                     # Admin moderation & master data management
│   │   ├── auth/                      # Authentication, session, and email verification
│   │   ├── posts/                     # Community posts, filtering, and reporting
│   │   ├── reviews/                   # Structured university reviews (user & university)
│   │   ├── scoreSystem/               # Weighted scoring and reputation calculation
│   │   ├── users/                     # User domain helper services
│   │   └── votes/                     # Post voting and endorsement logic
│   └── view/                          # Static frontend assets (HTML, CSS, JS)
├── docs/
│   └── api/                           # API specification contracts
├── tests/                             # Vitest unit and integration test suite
├── package.json
└── tsconfig.json
```
