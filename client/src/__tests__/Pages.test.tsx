import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminPage } from "../pages/AdminPage";
import { CheckInboxPage } from "../pages/CheckInboxPage";
import { CompleteProfilePage } from "../pages/CompleteProfilePage";
import { ForgotPasswordPage } from "../pages/ForgotPasswordPage";
import { PostsPage } from "../pages/PostsPage";
import { RateUniversityPage } from "../pages/RateUniversityPage";
import { ResetPasswordPage } from "../pages/ResetPasswordPage";
import { UniversityReviewsPage } from "../pages/UniversityReviewsPage";
import { VerifyEduPage } from "../pages/VerifyEduPage";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal(
      this: HTMLDialogElement,
    ) {
      this.open = true;
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close(
      this: HTMLDialogElement,
    ) {
      this.open = false;
      this.dispatchEvent(new Event("close"));
    };
  }
});

describe("Chirpy migrated pages", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.stubGlobal("scrollTo", vi.fn());
    vi.stubGlobal("confirm", vi.fn(() => true));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders CheckInboxPage in signup mode and resends verification email", async () => {
    window.sessionStorage.setItem(
      "chirpy:pendingSignupEmail",
      "alice@g.bracu.ac.bd",
    );
    window.sessionStorage.setItem(
      "chirpy:pendingSignupUniversity",
      "BRAC University",
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/auth/me") return jsonResponse({}, 401);
        if (url === "/api/auth/resend-email-verification") {
          return jsonResponse({ message: "Verification link resent." });
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/check-email"]}>
        <CheckInboxPage mode="signup" />
      </MemoryRouter>,
    );

    expect(screen.getByText("Sent to alice@g.bracu.ac.bd")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Resend verification email" }),
    );
    expect(
      await screen.findByText("Verification link resent."),
    ).toHaveAttribute("data-state", "success");
  });

  it("submits ForgotPasswordPage and navigates to /check-reset-email", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/auth/me") return jsonResponse({}, 401);
        if (url === "/api/auth/forgot-password") {
          return jsonResponse({ message: "Reset email dispatched." });
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/forgot-password"]}>
        <Routes>
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route
            path="/check-reset-email"
            element={<CheckInboxPage mode="reset" />}
          />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(
      screen.getByLabelText("Email address"),
      "student@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(
      await screen.findByText("Requested for student@example.com"),
    ).toBeVisible();
  });

  it("shows missing-token message on ResetPasswordPage when no token is provided", () => {
    render(
      <MemoryRouter initialEntries={["/reset-password"]}>
        <ResetPasswordPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { name: "Reset link required" }),
    ).toBeVisible();
  });

  it("verifies token and completes profile on CompleteProfilePage", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/auth/verify-email") {
        return jsonResponse({
          message: "Email verified.",
          user: {
            userId: "u-1",
            username: null,
            universityDepartmentId: null,
            isVerified: false,
            role: "user",
            isProfileComplete: false,
          },
          matchedUniversity: null,
        });
      }
      if (url === "/api/auth/university-departments") {
        return jsonResponse({
          universityDepartments: [
            {
              universityDepartmentId: "ud-1",
              universityId: "u-bracu",
              universityName: "BRAC University",
              universityShortName: "BRACU",
              departmentId: "d-cs",
              departmentName: "Computer Science",
              departmentAbbreviation: "CS",
              eduMailDomains: ["g.bracu.ac.bd"],
            },
          ],
        });
      }
      if (url === "/api/auth/complete-profile") {
        return jsonResponse({
          message: "Profile saved.",
          user: {
            userId: "u-1",
            username: "campus_student",
            universityDepartmentId: "ud-1",
            isVerified: false,
            role: "user",
            isProfileComplete: true,
          },
        });
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    window.sessionStorage.setItem("chirpy:pendingVerificationToken", "tok-123");
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/complete-profile"]}>
        <Routes>
          <Route path="/complete-profile" element={<CompleteProfilePage />} />
          <Route path="/posts" element={<div>Posts Destination</div>} />
        </Routes>
      </MemoryRouter>,
    );

    const usernameInput = await screen.findByLabelText("Username");
    await user.type(usernameInput, "campus_student");
    await user.selectOptions(screen.getByLabelText("University"), "u-bracu");
    await user.selectOptions(screen.getByLabelText("Department"), "d-cs");
    await user.click(screen.getByRole("button", { name: "Complete profile" }));

    expect(await screen.findByText("Posts Destination")).toBeVisible();
  });

  it("validates university domain on VerifyEduPage for unverified student", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/auth/me") {
          return jsonResponse({
            user: {
              userId: "u-1",
              username: "student1",
              universityDepartmentId: "ud-1",
              isVerified: false,
              role: "user",
              isProfileComplete: true,
            },
          });
        }
        if (url === "/api/auth/edu-verification/status") {
          return jsonResponse({
            isVerified: false,
            eduMailAddress: null,
            departmentName: "Computer Science",
            university: {
              name: "BRAC University",
              shortName: "BRACU",
              eduMailDomains: ["g.bracu.ac.bd"],
            },
            pendingVerification: null,
          });
        }
        if (url === "/api/auth/edu-verification/request") {
          return jsonResponse({ message: "Verification link sent." });
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/verify-edu"]}>
        <VerifyEduPage />
      </MemoryRouter>,
    );

    const emailInput = await screen.findByLabelText(
      "Institutional email address",
    );
    await user.type(emailInput, "student@gmail.com");
    await user.click(
      screen.getByRole("button", { name: "Send verification link" }),
    );
    expect(
      await screen.findByText(/Use a BRAC University email ending in/i),
    ).toBeVisible();

    await user.clear(emailInput);
    await user.type(emailInput, "student@g.bracu.ac.bd");
    await user.click(
      screen.getByRole("button", { name: "Send verification link" }),
    );
    expect(await screen.findByText("Verification link sent.")).toBeVisible();
  });

  it("loads PostsPage feed, filters by university, votes, and publishes a review", async () => {
    let postsState = [
      {
        postId: "p-1",
        content: "Great faculty support in the CS labs.",
        sentiment: "positive",
        createdAt: new Date().toISOString(),
        score: 5,
        userVote: 0,
        isAuthor: false,
        authorVerified: true,
        university: { name: "BRAC University", shortName: "BRACU" },
        department: { name: "Computer Science", abbreviation: "CS" },
        tags: [{ tagId: "t-1", name: "Academics" }],
      },
    ];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/auth/me") {
          return jsonResponse({
            user: {
              userId: "u-1",
              username: "student1",
              universityDepartmentId: "ud-1",
              isVerified: true,
              role: "user",
              isProfileComplete: true,
            },
          });
        }
        if (url === "/api/auth/university-departments") {
          return jsonResponse({
            universityDepartments: [
              {
                universityDepartmentId: "ud-1",
                universityId: "u-bracu",
                universityName: "BRAC University",
                universityShortName: "BRACU",
                departmentId: "d-cs",
                departmentName: "Computer Science",
                departmentAbbreviation: "CS",
                eduMailDomains: ["g.bracu.ac.bd"],
              },
            ],
          });
        }
        if (url === "/api/posts/tags") {
          return jsonResponse({
            tags: [{ tagId: "t-1", name: "Academics" }],
          });
        }
        if (url.startsWith("/api/posts?")) {
          return jsonResponse({
            posts: postsState,
            pagination: { page: 1, totalPages: 1, total: postsState.length },
          });
        }
        if (url === "/api/scores/universities/u-bracu") {
          return jsonResponse({
            overallRating: 4.3,
            totalReviewCount: 12,
            totalPostCount: 4,
          });
        }
        if (url === "/api/posts/p-1/vote" && init?.method === "POST") {
          return jsonResponse({ score: 7, userVote: 1 });
        }
        if (url === "/api/posts" && init?.method === "POST") {
          postsState = [
            {
              postId: "p-2",
              content: "Solid lab resources and quiet library floors.",
              sentiment: "positive",
              createdAt: new Date().toISOString(),
              score: 0,
              userVote: 0,
              isAuthor: true,
              authorVerified: true,
              university: { name: "BRAC University", shortName: "BRACU" },
              department: { name: "Computer Science", abbreviation: "CS" },
              tags: [{ tagId: "t-1", name: "Academics" }],
            },
            ...postsState,
          ];
          return jsonResponse({ postId: "p-2" }, 201);
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/posts"]}>
        <PostsPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText("Great faculty support in the CS labs."),
    ).toBeVisible();

    await user.selectOptions(screen.getByLabelText("University"), "u-bracu");
    expect(await screen.findByText("4.3 / 5")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Upvote this review" }));
    await waitFor(() => {
      expect(screen.getByText("7")).toBeVisible();
    });

    await user.click(screen.getByRole("button", { name: "Write a review" }));
    await user.type(
      screen.getByLabelText("Your review"),
      "Solid lab resources and quiet library floors.",
    );
    await user.click(screen.getByRole("button", { name: "Publish review" }));
    expect(
      await screen.findByText("Review published successfully!"),
    ).toHaveAttribute("data-state", "success");
  });

  it("filters universities and displays category breakdown on UniversityReviewsPage", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/auth/me") return jsonResponse({}, 401);
        if (url === "/api/scores/universities") {
          return jsonResponse({
            universities: [
              {
                universityId: "u-bracu",
                name: "BRAC University",
                shortName: "BRACU",
                averageRating: 4.2,
                reviewCount: 15,
                postCount: 8,
              },
              {
                universityId: "u-nsu",
                name: "North South University",
                shortName: "NSU",
                averageRating: 3.9,
                reviewCount: 10,
                postCount: 3,
              },
            ],
          });
        }
        if (url === "/api/scores/universities/u-bracu") {
          return jsonResponse({
            overallRating: 4.2,
            totalReviewCount: 15,
            totalPostCount: 8,
            tags: [
              {
                tagId: "t-1",
                name: "Academics",
                description: "Curriculum rigor and teaching quality.",
                averageRating: 4.4,
                reviewCount: 15,
                postCount: 5,
              },
            ],
          });
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/university-reviews"]}>
        <UniversityReviewsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("BRAC University")).toBeVisible();
    expect(screen.getByText("North South University")).toBeVisible();

    await user.type(screen.getByLabelText("Filter universities"), "BRAC");
    expect(screen.queryByText("North South University")).toBeNull();

    await user.click(screen.getByRole("link", { name: /BRAC University/i }));
    expect(await screen.findByText("Academics")).toBeVisible();
    expect(screen.getByText("Read BRACU reviews")).toBeVisible();
  });

  it("scores categories and submits an atomic review on RateUniversityPage", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/reviews/tags") {
          return jsonResponse({
            tags: [
              {
                tagId: "t-1",
                name: "Academics",
                description: "Course quality and exams.",
                longDescription: "Lab quality | Fair exams || Clubs are separate.",
                ratingRubric: null,
              },
            ],
          });
        }
        if (url === "/api/auth/me") {
          return jsonResponse({
            user: {
              userId: "u-1",
              username: "verified_student",
              universityDepartmentId: "ud-1",
              isVerified: true,
              role: "user",
              isProfileComplete: true,
            },
          });
        }
        if (url === "/api/reviews/me") {
          return jsonResponse({ hasReviewed: false });
        }
        if (url === "/api/auth/university-departments") {
          return jsonResponse({
            universityDepartments: [
              {
                universityDepartmentId: "ud-1",
                universityId: "u-bracu",
                universityName: "BRAC University",
                universityShortName: "BRACU",
                departmentId: "d-cs",
                departmentName: "Computer Science",
                departmentAbbreviation: "CS",
                eduMailDomains: ["g.bracu.ac.bd"],
              },
            ],
          });
        }
        if (url === "/api/reviews" && init?.method === "POST") {
          return jsonResponse({ message: "Saved" }, 201);
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/rate-university"]}>
        <RateUniversityPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "Academics" }),
    ).toBeVisible();
    expect(screen.getByText("Lab quality")).toBeVisible();

    await user.click(screen.getByRole("radio", { name: /4 out of 5/i }));
    await user.click(screen.getByRole("button", { name: /Review ratings/i }));

    expect(
      await screen.findByRole("heading", {
        name: "Confirm your category ratings",
      }),
    ).toBeVisible();

    await user.click(screen.getByRole("button", { name: /Submit 1 ratings/i }));
    expect(
      await screen.findByRole("heading", { name: "Ratings saved" }),
    ).toBeVisible();
  });

  it("gates non-admins and renders metrics and reports tab for admins on AdminPage", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/auth/me") {
          return jsonResponse({
            user: {
              userId: "u-2",
              username: "regular_user",
              universityDepartmentId: "ud-1",
              isVerified: true,
              role: "user",
              isProfileComplete: true,
            },
          });
        }
        return jsonResponse({}, 404);
      }),
    );

    const { unmount } = render(
      <MemoryRouter initialEntries={["/admin"]}>
        <AdminPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Administrator Access Required",
      }),
    ).toBeVisible();
    unmount();

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/auth/me") {
          return jsonResponse({
            user: {
              userId: "u-admin",
              username: "admin1",
              universityDepartmentId: "ud-1",
              isVerified: true,
              role: "admin",
              isProfileComplete: true,
            },
          });
        }
        if (url === "/api/admin/metrics") {
          return jsonResponse({
            totalUsers: 42,
            verifiedStudents: 30,
            totalReviews: 18,
            publishedReviews: 16,
            hiddenReviews: 2,
            pendingReports: 1,
            totalUniversities: 5,
            totalDepartments: 12,
            totalTags: 8,
          });
        }
        if (url.startsWith("/api/admin/reports?")) {
          return jsonResponse({
            reports: [
              {
                reportId: "r-1",
                postId: "p-1",
                postContent: "Flagged post content",
                authorUniversityName: "BRAC University",
                authorDepartmentName: "CS",
                reason: "Spam or promotional",
                reporterUsername: "reporter1",
                createdAt: new Date().toISOString(),
                status: "pending",
              },
            ],
            page: 1,
            totalPages: 1,
            total: 1,
          });
        }
        if (url === "/api/admin/reports/r-1" && init?.method === "PATCH") {
          return jsonResponse({ message: "Updated" });
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/admin"]}>
        <AdminPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "Admin Control Panel" }),
    ).toBeVisible();
    expect(screen.getByText("42")).toBeVisible();

    const table = await screen.findByRole("table");
    expect(within(table).getByText("Flagged post content")).toBeVisible();

    await user.click(within(table).getByRole("button", { name: "Dismiss" }));
    expect(await screen.findByText("Report dismissed")).toBeVisible();
  });
});
