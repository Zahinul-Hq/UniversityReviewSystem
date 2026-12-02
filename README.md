# UniOpinion

**Honest, community-driven university reviews and structured campus ratings for students.**

[![Node.js](https://img.shields.io/badge/Node.js-22.14-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)](https://neon.tech/)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle-ORM-C5F74F?logo=drizzle&logoColor=black)](https://orm.drizzle.team/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](#license)

> **Live Demo:** `[Add your live UniOpinion URL here]`

---

## Overview

Choosing or navigating a university often depends on details that brochures never cover: advising quality, lab maintenance, grading fairness, administration responsiveness, and day-to-day campus life.

**UniOpinion** gives students a pseudonymous space to share firsthand campus reviews alongside structured 1–5 category ratings, organized by university, department, and evaluation topic—while keeping personal email addresses private.

---

## Key Features

### Community Review Posts
- Signed-in students with completed profiles can publish campus posts tied to their registered university and department.
- Each post includes a title, review body, sentiment (`positive` or `negative`), and 1–2 topic tags.
- New posts go through an admin moderation workflow (`pending` → `published`, `rejected`, or `hidden`) before appearing publicly.
- Peers can endorse or disagree with published posts via voting, and flag problematic content with structured reports.

### Structured 1–5 Campus Ratings
- Verified students can submit one complete 1–5 evaluation across every active campus category (such as academics, facilities, administration, and student life), guided by per-category rating rubrics.
- Category averages and overall university scores are aggregated and browseable across all active universities.

### How Posts Affect University Ratings
- Once a university has verified structured ratings in a category, published community posts tagged with that category also influence the university's live category rating and overall score.
- **Positive** posts nudge the tagged category rating upward, while **negative** posts pull it downward.
- Community votes determine how much weight a post carries: posts with strong net agreement have a greater impact, while posts that receive net disagreement have their influence reduced.
- Contributions from `.edu`-verified students—both as post authors and as voters—carry more weight than those from unverified accounts.

### Two-Tier Verification & Pseudonymity
- **Account verification:** Every user verifies their primary email address via a time-limited token link before accessing the platform.
- **Institutional student verification:** Signing up with a supported university email domain (such as `.edu` or `.edu.bd`) verifies campus affiliation automatically. Students who sign up with a personal email can verify their institutional address later from `/verify-edu`.
- **Public pseudonymity:** Public posts display only the user's chosen `@username` and university/department affiliation—never their email address.

### Admin & Moderation Console
- Role-gated admin dashboard (`/admin`) and API (`/api/admin`) for platform metrics, post approval/rejection/removal, user report resolution, user role and verification management, and managing the universities, departments, and evaluation tags catalog.

### Security & Abuse Controls
- Password hashing with **Argon2**.
- Server-side sessions stored in **PostgreSQL** (`HttpOnly`, `SameSite=Lax`, and `Secure` in production).
- Database-backed rate limiting across registration, login, email verification, password reset, `.edu` verification, post creation/editing, voting, and reporting.

---

## Screenshots

> Add screenshots of your deployed UniOpinion pages below.

| Home & University Ratings | Community Posts Feed |
| :---: | :---: |
| `![University Ratings](path/to/university-reviews.png)` | `![Community Posts](path/to/posts-feed.png)` |

| Rate Your University | Admin Moderation Console |
| :---: | :---: |
| `![Rate University](path/to/rate-university.png)` | `![Admin Console](path/to/admin-dashboard.png)` |

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, React Router 7, Vite 8, Tailwind CSS 4, TypeScript |
| **Backend** | Node.js 22, Express 5, TypeScript, Express Session (Postgres-backed) |
| **Database** | PostgreSQL (Neon), Drizzle ORM, Drizzle Kit migrations |
| **Auth & Email** | Argon2 password hashing, Resend API for transactional verification & reset emails |
| **Testing** | Vitest, React Testing Library, jsdom |
| **Deployment** | Vercel (Express + static SPA bundle), Neon Postgres |

---

## Architecture & Project Structure

UniOpinion is structured as a modular monolith: a TypeScript Express API (`src/`) that also serves the compiled React SPA (`client/` → `public/spa/`). Backend features are organized by domain module with clear separation between routes, HTTP handlers, business-logic services, and Drizzle database queries.

```text
.
├── client/                     # React + Vite + Tailwind frontend SPA
│   ├── index.html
│   └── src/
│       ├── components/         # Reusable UI components (Navbar, PostCard, FilterRail, etc.)
│       ├── lib/                # API client, auth helpers, formatting utilities
│       ├── pages/              # Route pages (Posts, WriteReview, RateUniversity, Admin, Auth, etc.)
│       ├── styles/             # Global styles
│       └── __tests__/          # Frontend component & page tests
├── public/
│   ├── assets/                 # Static assets, logo, design system stylesheets
│   └── spa/                    # Production Vite build output served by Express
├── scripts/
│   └── seed-admin.js           # Utility script to seed a local admin account
├── src/                        # Express + TypeScript backend
│   ├── app.ts                  # Express app setup, sessions, API routers, SPA routes
│   ├── index.ts                # HTTP server entrypoint
│   ├── config.ts               # Centralized environment configuration
│   ├── api/                    # Shared error classes, middleware, Postgres session store
│   ├── db/
│   │   ├── index.ts            # Postgres pool, Drizzle instance, auto-migration hook
│   │   ├── schema.ts           # Drizzle PostgreSQL schema definitions
│   │   ├── migrations/         # Versioned SQL migrations
│   │   └── queries/            # Domain-specific database query modules
│   └── modules/                # Feature modules (routes, handlers, services, types)
│       ├── admin/              # Moderation & catalog management
│       ├── auth/               # Signup, login, password reset, .edu verification, mailer
│       ├── posts/              # Review posts, moderation status, reporting
│       ├── profile/            # Authenticated user profile summary
│       ├── reviews/            # Structured 1–5 university ratings & tag rubrics
│       ├── scoreSystem/        # Blended university & category score aggregation
│       └── votes/              # Post agree/disagree voting
├── tests/                      # Backend unit & service tests (Vitest)
├── drizzle.config.ts           # Drizzle Kit configuration
├── vercel.json                 # Vercel Express deployment config
├── vite.config.ts              # Vite dev proxy & SPA build config
└── vitest.config.ts            # Vitest test runner config
```

---

## Getting Started

### Prerequisites

- **Node.js** `22.14.0` (see `.nvmrc`) and `npm`
- **PostgreSQL** database (local PostgreSQL or a [Neon](https://neon.tech/) project)
- **Resend API key** (optional for local development if testing without outbound email, required for live verification/reset emails)

### 1. Clone & Install

```bash
git clone <your-repository-url>
cd <your-repository-directory>
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

```env
PORT=8080
PLATFORM=dev
DATABASE_URL=postgres://USER:PASSWORD@HOST/DATABASE?sslmode=require
DATABASE_URL_UNPOOLED=postgres://USER:PASSWORD@HOST/DATABASE?sslmode=require
SESSION_SECRET=replace-with-a-long-random-secret
SESSION_NAME=uniopinion.sid
SESSION_MAX_AGE=86400000
RESEND_API_KEY=re_your_api_key
RESEND_FROM_ADDRESS=UniOpinion <no-reply@example.com>
APP_BASE_URL=http://localhost:8080
ADMIN_EMAILS=admin@example.com
```

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `PORT` | No | `8080` | Port the Express server listens on |
| `PLATFORM` | No | `dev` | Set to `prod` in production (enables `Secure` session cookies) |
| `DATABASE_URL` | Yes | — | Pooled PostgreSQL connection string (also accepts `DB_URL`) |
| `DATABASE_URL_UNPOOLED` | No | `DATABASE_URL` | Direct/unpooled connection string used for Drizzle migrations |
| `SESSION_SECRET` | Recommended | Built-in dev fallback | Long random secret used to sign session cookies |
| `SESSION_NAME` | No | Default session cookie name | Cookie name for Express sessions |
| `SESSION_MAX_AGE` | No | `86400000` (24h) | Session lifetime in milliseconds |
| `RESEND_API_KEY` | For email | — | Resend API key for verification and password-reset emails |
| `RESEND_FROM_ADDRESS` | For email | — | Sender address for outbound emails |
| `APP_BASE_URL` | In prod | `http://localhost:<PORT>` | Base URL used to build email verification and reset links |
| `ADMIN_EMAILS` | No | — | Comma-separated list of admin email addresses |

### 3. Database Migrations

When starting the server locally (`NODE_ENV !== "test"` and `VERCEL !== "1"`), UniOpinion automatically runs pending SQL migrations from `src/db/migrations/` against `DATABASE_URL_UNPOOLED` (or `DATABASE_URL`).

You can also manage migrations manually with Drizzle Kit:

```bash
# Generate a new migration after editing src/db/schema.ts
npx drizzle-kit generate

# Apply migrations directly
npx drizzle-kit migrate
```

### 4. Run Locally

**Development mode (hot-reloading frontend + Express API):**

Run the backend and Vite dev server in two terminals:

```bash
# Terminal 1 — Build & start Express API on http://localhost:8080
npm run dev

# Terminal 2 — Start Vite dev server on http://localhost:5173 (proxies /api & /assets to :8080)
npm run dev:client
```

**Production-like local build (single server):**

```bash
npm run build
npm start
```

The Express server will serve both the API (`/api/*`) and the built React SPA at `http://localhost:8080`.

### 5. Seed a Local Admin Account (Optional)

Ensure your database has at least one active university/department mapping (created by migrations), then run:

```bash
npm run seed:admin
```

This builds the server and creates or updates a verified local admin account, printing the generated login details to the terminal.

---

## Available Scripts

| Script | Description |
| :--- | :--- |
| `npm run dev` | Compile TypeScript server and start Express on `PORT` |
| `npm run dev:client` | Start Vite dev server (`http://localhost:5173`) with API proxy |
| `npm run build` | Build both server (`dist/`) and client SPA (`public/spa/`) |
| `npm run build:server` | Compile backend TypeScript (`tsc`) |
| `npm run build:client` | Build frontend React SPA with Vite |
| `npm start` | Start the compiled production server (`node dist/index.js`) |
| `npm run typecheck` | Run TypeScript type checks for both server and client |
| `npm test` | Run the full Vitest backend and frontend test suite |
| `npm run seed:admin` | Build server and seed a local admin account |

---

## API Reference

All API endpoints are prefixed with `/api`. Protected routes require an authenticated session cookie; admin routes require `role = "admin"`.

### Health
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api` | Public | Health check |

### Authentication & Verification (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/university-departments` | Public | List active universities and their departments |
| `POST` | `/api/auth/register` | Public | Create account and send primary email verification link |
| `POST` | `/api/auth/verify-email` | Public | Verify primary email using token |
| `POST` | `/api/auth/resend-email-verification` | Public | Resend primary verification email |
| `POST` | `/api/auth/complete-profile` | Auth | Set `@username` and university/department affiliation |
| `POST` | `/api/auth/login` | Public | Sign in and create session |
| `POST` | `/api/auth/logout` | Public | Destroy current session |
| `GET` | `/api/auth/me` | Auth | Get current authenticated user session details |
| `POST` | `/api/auth/forgot-password` | Public | Request password reset email |
| `POST` | `/api/auth/verify-reset-token` | Public | Validate a password reset token |
| `POST` | `/api/auth/reset-password` | Public | Reset password with valid token |
| `GET` | `/api/auth/edu-verification/status` | Auth | Check institutional `.edu` verification status |
| `POST` | `/api/auth/edu-verification/request` | Auth | Send `.edu` verification link to university email |
| `POST` | `/api/auth/edu-verification/inspect` | Public | Inspect a `.edu` verification token before confirming |
| `POST` | `/api/auth/edu-verification/confirm` | Public | Confirm `.edu` email verification |

### Profile (`/api/profile`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/profile/me` | Auth | Get current user's profile, verification status, and activity summary |

### Community Posts & Votes (`/api/posts`, `/api/votes`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/posts/tags` | Public | List active post/review topic tags |
| `GET` | `/api/posts` | Public | Browse and filter published posts |
| `GET` | `/api/posts/mine` | Auth | List the current user's own posts (including pending/rejected) |
| `GET` | `/api/posts/:postId` | Public | View a single post |
| `POST` | `/api/posts` | Auth | Submit a new campus review post |
| `PATCH` | `/api/posts/:postId` | Auth | Edit own post |
| `DELETE` | `/api/posts/:postId` | Auth | Delete own post |
| `POST` | `/api/posts/:postId/vote` | Auth | Cast, switch, or remove an agree/disagree vote |
| `POST` | `/api/posts/:postId/report` | Auth | Report a post for moderation review |

### Structured University Reviews & Scores (`/api/reviews`, `/api/scores`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reviews/tags` | Public | List active rating categories and 1–5 rubrics |
| `GET` | `/api/reviews/me` | Auth | Check current user's structured review eligibility & submission |
| `POST` | `/api/reviews` | Auth (Verified) | Submit structured 1–5 campus ratings |
| `GET` | `/api/reviews/universities` | Public | List universities with structured review summaries |
| `GET` | `/api/reviews/universities/:universityId` | Public | Get detailed structured ratings for a university |
| `GET` | `/api/scores/universities` | Public | List universities with blended scores (reviews + posts) |
| `GET` | `/api/scores/universities/:universityId` | Public | Get blended category and overall scores for a university |

### Admin & Moderation (`/api/admin`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/metrics` | Admin | Platform counts and moderation metrics |
| `GET` | `/api/admin/posts` | Admin | List posts across all moderation statuses |
| `POST` | `/api/admin/posts/:postId/approve` | Admin | Approve and publish a pending post |
| `POST` | `/api/admin/posts/:postId/reject` | Admin | Reject a post with a reason |
| `PATCH` | `/api/admin/posts/:postId/status` | Admin | Update post moderation status |
| `DELETE` | `/api/admin/posts/:postId` | Admin | Permanently delete a post |
| `GET` | `/api/admin/reports` | Admin | List user-submitted post reports |
| `PATCH` | `/api/admin/reports/:reportId` | Admin | Update report resolution status |
| `GET` | `/api/admin/users` | Admin | List registered users |
| `PATCH` | `/api/admin/users/:userId/verification` | Admin | Update user verification status |
| `PATCH` | `/api/admin/users/:userId/role` | Admin | Update user role |
| `GET` / `POST` / `PATCH` | `/api/admin/universities[/:universityId]` | Admin | Manage university catalog and `.edu` domains |
| `GET` / `POST` / `PATCH` | `/api/admin/departments[/:departmentId]` | Admin | Manage department catalog |
| `GET` / `POST` / `PATCH` | `/api/admin/tags[/:tagId]` | Admin | Manage rating/post tags and rubrics |

---

## Testing

Run the unit and component test suite with Vitest:

```bash
npm test
```

Run TypeScript type checking across both backend and frontend:

```bash
npm run typecheck
```

---

## Deployment (Vercel + Neon)

UniOpinion includes a `vercel.json` configured for Vercel's Express framework support alongside Neon PostgreSQL.

1. **Provision a Neon PostgreSQL database** and copy both the **pooled** (`DATABASE_URL`) and **direct/unpooled** (`DATABASE_URL_UNPOOLED`) connection strings.
2. **Apply database migrations** against your Neon database before or during deployment:
   ```bash
   DATABASE_URL_UNPOOLED="<your-neon-unpooled-url>" npx drizzle-kit migrate
   ```
   *(Auto-migrations are intentionally skipped when `VERCEL=1` to avoid running DDL on serverless cold starts.)*
3. **Import the repository in Vercel** and set the build command to `npm run build`.
4. **Configure Environment Variables** in Vercel:
   - `PLATFORM=prod`
   - `DATABASE_URL` and `DATABASE_URL_UNPOOLED`
   - `SESSION_SECRET` (strong random string)
   - `APP_BASE_URL` (your production HTTPS domain, e.g., `https://uniopinion.example.com`)
   - `RESEND_API_KEY` and `RESEND_FROM_ADDRESS`
   - `ADMIN_EMAILS` (optional)
5. **Deploy**—Vercel serves the Express app and the built React SPA from `public/spa`.

---

## Contributing

Contributions are welcome:

1. Fork the repository and create a feature branch (`git checkout -b feat/your-feature`).
2. Follow the repository's TypeScript and architecture conventions.
3. Add or update tests for any behavior changes.
4. Verify your changes pass `npm run typecheck`, `npm test`, and `npm run build`.
5. Open a pull request with a clear description of the change.

---

## License

This project is licensed under the **ISC License** (see `package.json`).
