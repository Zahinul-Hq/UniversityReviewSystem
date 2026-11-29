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
        title: "Strong CS lab support",
        content: "Great faculty support in the CS labs.",
        sentiment: "positive",
        createdAt: new Date().toISOString(),
        score: 5,
        upvotes: 6,
        downvotes: 1,
        userVote: 0,
        isAuthor: false,
        authorUsername: "campus_reviewer",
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
          return jsonResponse({
            score: 6,
            upvotes: 7,
            downvotes: 1,
            userVote: 1,
          });
        }
        if (url === "/api/posts" && init?.method === "POST") {
          postsState = [
            {
              postId: "p-2",
              title: "Quiet library & solid labs",
              content: "Solid lab resources and quiet library floors.",
              sentiment: "positive",
              createdAt: new Date().toISOString(),
              score: 0,
              upvotes: 0,
              downvotes: 0,
              userVote: 0,
              isAuthor: true,
              authorUsername: "student1",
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

    const firstCard = (
      await screen.findByText("Great faculty support in the CS labs.")
    ).closest("article");
    expect(firstCard).not.toBeNull();
    const withinFirstCard = within(firstCard as HTMLElement);
    expect(
      withinFirstCard.getByRole("heading", {
        level: 2,
        name: "Strong CS lab support",
      }),
    ).toBeVisible();
    expect(withinFirstCard.getByText("@campus_reviewer")).toBeVisible();
    expect(withinFirstCard.getByText(/BRAC University/)).toBeVisible();
    expect(withinFirstCard.getByText("CS")).toBeVisible();
    expect(withinFirstCard.getByText("Verified student")).toBeInTheDocument();
    expect(withinFirstCard.getByText("Positive")).toBeVisible();
    expect(withinFirstCard.getByText("#Academics")).toBeVisible();
    expect(
      withinFirstCard.getByRole("button", { name: "Report review" }),
    ).toBeVisible();
    expect(
      withinFirstCard.queryByRole("button", { name: "Delete review" }),
    ).toBeNull();

    // Defaults to all universities and departments sorted by newest
    expect(screen.getByLabelText("University")).toHaveValue("");
    expect(screen.getByLabelText("Department")).toHaveValue("");
    expect(screen.queryByText("4.3 / 5")).toBeNull();
    expect(screen.queryByText(/University rating/i)).toBeNull();

    await user.click(
      withinFirstCard.getByRole("button", { name: "Agree with this review" }),
    );
    await waitFor(() => {
      expect(withinFirstCard.getByText("7")).toBeVisible();
      expect(withinFirstCard.getByText("1")).toBeVisible();
    });

    await user.click(screen.getByRole("button", { name: "Write a review" }));
    const firstComposer = screen.getByRole("dialog", {
      name: "Share your review",
    });
    await user.click(within(firstComposer).getByLabelText("#Academics"));
    await user.type(
      within(firstComposer).getByLabelText("Title"),
      "Quiet library & solid labs",
    );
    await user.type(
      within(firstComposer).getByLabelText("Your review"),
      "Solid lab resources and quiet library floors.",
    );
    await user.click(
      within(firstComposer).getByRole("button", { name: "Publish review" }),
    );
    expect(
      await screen.findByText("Review published successfully!"),
    ).toHaveAttribute("data-state", "success");

    const ownCard = (
      await screen.findByText("Solid lab resources and quiet library floors.")
    ).closest("article");
    expect(ownCard).not.toBeNull();
    const withinOwnCard = within(ownCard as HTMLElement);
    expect(
      withinOwnCard.getByRole("heading", {
        level: 2,
        name: "Quiet library & solid labs",
      }),
    ).toBeVisible();
    expect(withinOwnCard.getByText("@student1")).toBeVisible();
    expect(
      withinOwnCard.getByRole("button", { name: "Agree with this review" }),
    ).toBeDisabled();
    expect(
      withinOwnCard.getByRole("button", { name: "Disagree with this review" }),
    ).toBeDisabled();
    expect(
      withinOwnCard.queryByRole("button", { name: "Report review" }),
    ).toBeNull();
    expect(
      withinOwnCard.queryByRole("button", { name: "Delete review" }),
    ).toBeNull();
  });

  it("collapses long posts behind See more / See less and falls back cleanly when authorUsername is absent", async () => {
    const longContent =
      "Lab facilities are modern and faculty office hours are genuinely helpful if you prepare questions ahead of time. Project courses push you to build real systems instead of memorizing slides, and seniors in the CS club run great review sessions before midterms. Course advising does get stressful right before deadlines, so plan backup sections early every semester.";

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/auth/me") return jsonResponse({}, 401);
        if (url === "/api/auth/university-departments") {
          return jsonResponse({ universityDepartments: [] });
        }
        if (url === "/api/posts/tags") {
          return jsonResponse({ tags: [] });
        }
        if (url.startsWith("/api/posts?")) {
          return jsonResponse({
            posts: [
              {
                postId: "p-long",
                title: null,
                content: longContent,
                sentiment: "negative",
                createdAt: new Date().toISOString(),
                score: -1,
                upvotes: 0,
                downvotes: 1,
                userVote: 0,
                isAuthor: false,
                authorVerified: false,
                university: { name: "BRAC University", shortName: "BRACU" },
                department: { name: "Computer Science", abbreviation: "CS" },
                tags: [{ tagId: "t-1", name: "Advising" }],
              },
            ],
            pagination: { page: 1, totalPages: 1, total: 1 },
          });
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

    const seeMoreBtn = await screen.findByRole("button", { name: "See more" });
    const card = seeMoreBtn.closest("article");
    expect(card).not.toBeNull();
    const withinCard = within(card as HTMLElement);

    expect(withinCard.queryByRole("heading", { level: 2 })).toBeNull();
    expect(withinCard.getByText("Student")).toBeVisible();
    expect(withinCard.queryByText("@")).toBeNull();
    expect(withinCard.getByText("Negative")).toBeVisible();
    expect(withinCard.getByText("#Advising")).toBeVisible();
    expect(withinCard.queryByText(/plan backup sections early every semester/i)).toBeNull();

    await user.click(seeMoreBtn);
    expect(
      withinCard.getByText(/plan backup sections early every semester/i),
    ).toBeVisible();
    const seeLessBtn = withinCard.getByRole("button", { name: "See less" });
    expect(seeLessBtn).toHaveAttribute("aria-expanded", "true");

    await user.click(seeLessBtn);
    expect(
      withinCard.getByRole("button", { name: "See more" }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("removes hero, defaults to newest across all campuses, supports searchable campus & department comboboxes, collapsible topic filter, and composer sentiment", async () => {
    const requestedUrls: string[] = [];
    let submittedPayload: Record<string, unknown> | null = null;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        requestedUrls.push(url);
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
              {
                universityDepartmentId: "ud-2",
                universityId: "u-nsu",
                universityName: "North South University",
                universityShortName: "NSU",
                departmentId: "d-eee",
                departmentName: "Electrical Engineering",
                departmentAbbreviation: "EEE",
                eduMailDomains: ["northsouth.edu"],
              },
            ],
          });
        }
        if (url === "/api/posts/tags") {
          return jsonResponse({
            tags: [
              { tagId: "t-1", name: "Academics & Co-curricular" },
              { tagId: "t-2", name: "Campus Culture" },
            ],
          });
        }
        if (url.startsWith("/api/posts?")) {
          return jsonResponse({
            posts: [
              {
                postId: "p-1",
                content: "Updated labs and steady mentorship.",
                sentiment: "neutral",
                createdAt: new Date().toISOString(),
                score: 3,
                upvotes: 4,
                downvotes: 1,
                userVote: 0,
                isAuthor: false,
                authorUsername: "lab_senior",
                authorVerified: true,
                university: { name: "BRAC University", shortName: "BRACU" },
                department: { name: "Computer Science", abbreviation: "CS" },
                tags: [{ tagId: "t-1", name: "Academics & Co-curricular" }],
              },
            ],
            pagination: { page: 1, totalPages: 1, total: 1 },
          });
        }
        if (url.startsWith("/api/scores/universities/")) {
          return jsonResponse({
            overallRating: 4.1,
            totalReviewCount: 10,
            totalPostCount: 3,
          });
        }
        if (url === "/api/posts" && init?.method === "POST") {
          submittedPayload = JSON.parse(String(init.body)) as Record<
            string,
            unknown
          >;
          return jsonResponse({ postId: "p-3" }, 201);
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
      await screen.findByText(
        "Updated labs and steady mentorship.",
        {},
        { timeout: 4000 },
      ),
    ).toBeVisible();

    // Hero, visible "Reviews (N)", score banner, and duplicate prompt bar are removed
    expect(screen.queryByText("Reviews (1)")).toBeNull();
    expect(screen.queryByText(/University rating/i)).toBeNull();
    expect(
      screen.getByRole("heading", { level: 1, name: "Student reviews" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /What’s your experience/i }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Write review" }),
    ).toHaveAttribute("aria-controls", "composer-dialog");

    // Initial feed query defaults to all campuses/departments sorted by newest
    expect(
      requestedUrls.find((u) => u.startsWith("/api/posts?")),
    ).toBe("/api/posts?page=1&limit=20&sort=newest");

    // Searchable University combobox filters by shortName and switches university (resetting department)
    const universityInput = screen.getByLabelText("University");
    await user.click(universityInput);
    await user.type(universityInput, "NSU");
    await user.click(
      screen.getByRole("option", { name: /North South University/i }),
    );
    await waitFor(() => {
      expect(
        requestedUrls.some(
          (u) => u.includes("universityId=u-nsu") && !u.includes("departmentId=d-cs"),
        ),
      ).toBe(true);
    });

    // Searchable Department combobox filters by abbreviation and emits departmentId
    const departmentInput = screen.getByLabelText("Department");
    await user.click(departmentInput);
    await user.type(departmentInput, "EEE");
    await user.click(
      screen.getByRole("option", { name: /Electrical Engineering/i }),
    );
    await waitFor(() => {
      expect(
        requestedUrls.some(
          (u) => u.includes("universityId=u-nsu") && u.includes("departmentId=d-eee"),
        ),
      ).toBe(true);
    });

    // Topic side flyout starts closed, closes on Escape restoring focus, and closes after selecting a topic
    const topicToggle = screen.getByRole("button", { name: /Topic/i });
    expect(topicToggle).toHaveAttribute("aria-expanded", "false");
    await user.click(topicToggle);
    expect(topicToggle).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Escape}");
    expect(topicToggle).toHaveAttribute("aria-expanded", "false");
    expect(topicToggle).toHaveFocus();

    await user.click(topicToggle);
    expect(topicToggle).toHaveAttribute("aria-expanded", "true");
    await user.click(
      screen.getByRole("button", { name: "Academics & Co-curricular" }),
    );
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes("tagId=t-1"))).toBe(true);
    });
    expect(topicToggle).toHaveAttribute("aria-expanded", "false");

    // Mobile filter toggle starts collapsed and toggles aria-expanded
    const mobileToggle = screen.getByRole("button", { name: /Filters/i });
    expect(mobileToggle).toHaveAttribute("aria-expanded", "false");
    await user.click(mobileToggle);
    expect(mobileToggle).toHaveAttribute("aria-expanded", "true");

    // 1-click Sort and Sentiment controls emit exact API queries
    await user.click(screen.getByRole("button", { name: "Top voted" }));
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes("sort=top"))).toBe(true);
    });

    await user.click(screen.getByRole("button", { name: "Negative" }));
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes("sentiment=negative"))).toBe(
        true,
      );
    });

    // Reset button clears all filters (including university & department) back to all reviews
    const resetBtn = screen.getByRole("button", { name: "Reset" });
    expect(resetBtn).toBeEnabled();
    await user.click(resetBtn);
    await waitFor(() => {
      expect(resetBtn).toBeDisabled();
    });
    expect(
      requestedUrls[requestedUrls.length - 1],
    ).toBe("/api/posts?page=1&limit=20&sort=newest");

    // Composer 1-click sentiment radio submits chosen sentiment
    await user.click(screen.getByRole("button", { name: "Write a review" }));
    const composerDialog = screen.getByRole("dialog", {
      name: "Share your review",
    });
    await user.click(within(composerDialog).getByLabelText("Neutral"));
    await user.click(
      within(composerDialog).getByLabelText("#Academics & Co-curricular"),
    );
    await user.type(
      within(composerDialog).getByLabelText("Title"),
      "Balanced core workload",
    );
    await user.type(
      within(composerDialog).getByLabelText("Your review"),
      "Balanced workload across core courses and labs.",
    );
    await user.click(
      within(composerDialog).getByRole("button", { name: "Publish review" }),
    );

    await waitFor(() => {
      expect(submittedPayload).toMatchObject({
        title: "Balanced core workload",
        sentiment: "neutral",
        tagIds: ["t-1"],
        content: "Balanced workload across core courses and labs.",
      });
    });
  });

  it("defaults PostsPage to all universities and departments for guests", async () => {
    const requestedUrls: string[] = [];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        requestedUrls.push(url);
        if (url === "/api/auth/me") return jsonResponse({}, 401);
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
          return jsonResponse({ tags: [] });
        }
        if (url.startsWith("/api/posts?")) {
          return jsonResponse({
            posts: [],
            pagination: { page: 1, totalPages: 1, total: 0 },
          });
        }
        return jsonResponse({}, 404);
      }),
    );

    render(
      <MemoryRouter initialEntries={["/posts"]}>
        <PostsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("No reviews found")).toBeVisible();
    expect(screen.getByLabelText("University")).toHaveValue("");
    expect(screen.getByLabelText("Department")).toHaveValue("");
    expect(
      requestedUrls.find((u) => u.startsWith("/api/posts?")),
    ).toBe("/api/posts?page=1&limit=20&sort=newest");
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
