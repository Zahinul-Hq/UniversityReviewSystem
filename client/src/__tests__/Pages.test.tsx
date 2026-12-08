import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminPage } from "../pages/AdminPage";
import { CheckInboxPage } from "../pages/CheckInboxPage";
import { CompleteProfilePage } from "../pages/CompleteProfilePage";
import { ForgotPasswordPage } from "../pages/ForgotPasswordPage";
import { PostsPage } from "../pages/PostsPage";
import { ProfilePage } from "../pages/ProfilePage";
import { RateUniversityPage } from "../pages/RateUniversityPage";
import { ResetPasswordPage } from "../pages/ResetPasswordPage";
import { UniversityReviewsPage } from "../pages/UniversityReviewsPage";
import { VerifyEduPage } from "../pages/VerifyEduPage";
import { WriteReviewPage } from "../pages/WriteReviewPage";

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

describe("UniOpinion migrated pages", () => {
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
      "uniopinion:pendingSignupEmail",
      "alice@g.bracu.ac.bd",
    );
    window.sessionStorage.setItem(
      "uniopinion:pendingSignupUniversity",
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

    window.sessionStorage.setItem("uniopinion:pendingVerificationToken", "tok-123");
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

  it("handles CompleteProfilePage edge cases: locked .edu university, catalog retry, live username checklist, and 409 taken username", async () => {
    let catalogAttempts = 0;
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/auth/verify-email") {
        return jsonResponse({
          valid: true,
          matchedUniversity: {
            universityId: "u-buet",
            universityName: "BUET",
            universityShortName: "BUET",
          },
        });
      }
      if (url === "/api/auth/university-departments") {
        catalogAttempts += 1;
        if (catalogAttempts === 1) {
          return jsonResponse({ error: "Temporary failure" }, 500);
        }
        return jsonResponse({
          universityDepartments: [
            {
              universityDepartmentId: "ud-buet-cse",
              universityId: "u-buet",
              universityName: "BUET",
              universityShortName: "BUET",
              departmentId: "d-cse",
              departmentName: "Computer Science",
              departmentAbbreviation: "CSE",
              eduMailDomains: ["buet.ac.bd"],
            },
          ],
        });
      }
      if (url === "/api/auth/complete-profile") {
        return jsonResponse({ error: "Username is already in use" }, 409);
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    window.sessionStorage.setItem("uniopinion:pendingVerificationToken", "tok-edu");
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/complete-profile"]}>
        <Routes>
          <Route path="/complete-profile" element={<CompleteProfilePage />} />
        </Routes>
      </MemoryRouter>,
    );

    const usernameInput = await screen.findByLabelText("Username");
    expect(screen.getByText(/Skip your real name, nickname, or student ID/)).toBeVisible();
    expect(
      screen.getByText(/Avoid vulgar, offensive, or inappropriate usernames/),
    ).toBeVisible();
    expect(screen.getByText(/Matched via BUET email:/)).toBeVisible();
    expect(screen.queryByRole("combobox", { name: "University" })).not.toBeInTheDocument();

    // Type username before retrying failed catalog load to confirm input is preserved
    await user.type(usernameInput, "quiet_owl_42");
    const retryButton = await screen.findByRole("button", { name: "Retry" });
    await user.click(retryButton);

    const deptSelect = screen.getByLabelText("Department");
    await waitFor(() => expect(deptSelect).not.toBeDisabled());
    expect(usernameInput).toHaveValue("quiet_owl_42");

    await user.selectOptions(deptSelect, "d-cse");
    await user.click(screen.getByRole("button", { name: "Complete profile" }));

    expect(
      await screen.findByText("That username is already taken. Try another."),
    ).toBeVisible();
    expect(usernameInput).toHaveAttribute("aria-invalid", "true");
    expect(usernameInput).toHaveFocus();
  });

  it("shows clear recovery actions on CompleteProfilePage when verification link is expired", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/auth/verify-email") {
          return jsonResponse({ error: "Verification link is invalid or expired" }, 400);
        }
        return jsonResponse({}, 404);
      }),
    );

    window.sessionStorage.setItem("uniopinion:pendingVerificationToken", "tok-expired");
    render(
      <MemoryRouter initialEntries={["/complete-profile"]}>
        <Routes>
          <Route path="/complete-profile" element={<CompleteProfilePage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", {
        name: "This verification link is no longer active",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Create account again" }),
    ).toHaveAttribute("href", "/#signup");
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute(
      "href",
      "/",
    );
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
          return jsonResponse({ postId: "p-2" }, 201);
        }
        if (url.startsWith("/api/posts/mine")) {
          return jsonResponse({
            posts: [
              {
                postId: "p-2",
                title: "Quiet library & solid labs",
                content: "Solid lab resources and quiet library floors.",
                sentiment: "positive",
                status: "pending",
                rejectionReason: null,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                publishedAt: null,
                university: {
                  universityId: "u-bracu",
                  name: "BRAC University",
                  shortName: "BRACU",
                },
                department: {
                  departmentId: "d-cs",
                  name: "Computer Science",
                  abbreviation: "CS",
                },
                tags: [{ tagId: "t-1", name: "Academics" }],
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
        <Routes>
          <Route path="/posts" element={<PostsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/write-review" element={<WriteReviewPage />} />
        </Routes>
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
    expect(within(screen.getByRole("main")).queryByText(/University rating/i)).toBeNull();

    await user.click(
      withinFirstCard.getByRole("button", { name: "Agree with this review" }),
    );
    await waitFor(() => {
      expect(withinFirstCard.getByText("7")).toBeVisible();
      expect(withinFirstCard.getByText("1")).toBeVisible();
    });

    await user.click(screen.getByRole("link", { name: "Write a review" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Write a review" }),
    ).toBeVisible();

    // Sentiment starts unselected; user chooses Positive before publishing
    expect(screen.getByLabelText("Positive")).not.toBeChecked();
    expect(screen.getByLabelText("Neutral")).not.toBeChecked();
    expect(screen.getByLabelText("Negative")).not.toBeChecked();

    await user.type(
      screen.getByLabelText("Headline"),
      "Quiet library & solid labs",
    );
    await user.type(
      screen.getByLabelText("Your review"),
      "Solid lab resources and quiet library floors.",
    );
    await user.click(screen.getByLabelText("Positive"));
    await user.click(screen.getByLabelText("#Academics"));
    await user.click(screen.getByRole("button", { name: "Submit review" }));
    const submittedNotice = await screen.findByText(
      "Submitted — your post will appear in the feed once an admin approves it.",
    );
    expect(submittedNotice.closest('[role="status"]')).toHaveAttribute(
      "data-state",
      "success",
    );

    const ownCard = (
      await screen.findByText("Solid lab resources and quiet library floors.")
    ).closest("article");
    expect(ownCard).not.toBeNull();
    const withinOwnCard = within(ownCard as HTMLElement);
    expect(
      withinOwnCard.getByRole("heading", {
        level: 3,
        name: "Quiet library & solid labs",
      }),
    ).toBeVisible();
    expect(withinOwnCard.getByText("Pending approval")).toBeVisible();
    expect(
      withinOwnCard.getByRole("button", { name: "Edit" }),
    ).toBeVisible();
    expect(
      withinOwnCard.getByRole("button", { name: "Delete" }),
    ).toBeVisible();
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
        <Routes>
          <Route path="/posts" element={<PostsPage />} />
          <Route path="/profile" element={<div>Profile Route</div>} />
          <Route path="/write-review" element={<WriteReviewPage />} />
        </Routes>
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
        <Routes>
          <Route path="/posts" element={<PostsPage />} />
          <Route path="/profile" element={<div>Profile Route</div>} />
          <Route path="/write-review" element={<WriteReviewPage />} />
        </Routes>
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
    expect(within(screen.getByRole("main")).queryByText(/University rating/i)).toBeNull();
    expect(
      screen.getByRole("heading", { level: 1, name: "Student reviews" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /What’s your experience/i }),
    ).toBeNull();
    expect(
      screen.getByRole("link", { name: "Write review" }),
    ).toHaveAttribute("href", "/write-review");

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

    // Dedicated /write-review page submits chosen Neutral sentiment
    await user.click(screen.getByRole("link", { name: "Write a review" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Write a review" }),
    ).toBeVisible();
    await user.click(screen.getByLabelText("Neutral"));
    await user.click(screen.getByLabelText("#Academics & Co-curricular"));
    await user.type(
      screen.getByLabelText("Headline"),
      "Balanced core workload",
    );
    await user.type(
      screen.getByLabelText("Your review"),
      "Balanced workload across core courses and labs.",
    );
    await user.click(screen.getByRole("button", { name: "Submit review" }));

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
    expect(screen.queryByText("Select 1 to 5")).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Keys 1–5 to select/i),
    ).not.toBeInTheDocument();

    const stepList = document.getElementById("rating-step-list");
    expect(stepList).not.toBeNull();
    expect(stepList).not.toHaveTextContent("Course quality and exams.");
    expect(stepList).not.toHaveTextContent("All required");

    await user.click(screen.getByRole("radio", { name: /4 out of 5/i }));
    expect(stepList).toHaveTextContent("4 / 5");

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

  it("locks the rating scale for guests and allows category browsing without preview banner", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/reviews/tags") {
          return jsonResponse({
            tags: [
              {
                tagId: "t-1",
                name: "Academics",
                description: "Course quality and exams.",
                longDescription: "Lab quality | Fair exams",
                ratingRubric: null,
              },
              {
                tagId: "t-2",
                name: "Campus Life",
                description: "Clubs and events.",
                longDescription: "Student clubs | Cultural fests",
                ratingRubric: null,
              },
            ],
          });
        }
        if (url === "/api/auth/me") {
          return jsonResponse({ user: null }, 401);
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

    expect(document.getElementById("rating-preview-banner")).toBeNull();
    expect(document.getElementById("rail-rated-count")).toBeNull();
    expect(screen.queryByText("Confirm and submit")).not.toBeInTheDocument();
    expect(screen.queryByText("Select 1 to 5")).not.toBeInTheDocument();

    const stepList = document.getElementById("rating-step-list");
    expect(stepList).not.toBeNull();
    expect(stepList).not.toHaveTextContent("Course quality and exams.");
    expect(stepList).not.toHaveTextContent("Clubs and events.");

    const lockLink = screen.getByRole("link", { name: /Log in or sign up/i });
    expect(lockLink).toHaveAttribute("href", "/");
    expect(document.getElementById("impact-fieldset")).toBeDisabled();

    // Pressing number keys does not score a locked scale
    await user.keyboard("4");
    expect(stepList).not.toHaveTextContent("4 / 5");

    // Previous/Next navigation still works across categories and stops at the last category
    const nextBtn = screen.getByRole("button", { name: /Next category/i });
    await user.click(nextBtn);
    expect(
      await screen.findByRole("heading", { name: "Campus Life" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: /Next category/i })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Previous" }));
    expect(
      await screen.findByRole("heading", { name: "Academics" }),
    ).toBeVisible();
  });

  it("locks the rating scale for unverified students with a verify university email link", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/reviews/tags") {
          return jsonResponse({
            tags: [
              {
                tagId: "t-1",
                name: "Academics",
                description: "Course quality and exams.",
                longDescription: "Lab quality | Fair exams",
                ratingRubric: null,
              },
            ],
          });
        }
        if (url === "/api/auth/me") {
          return jsonResponse({
            user: {
              userId: "u-unverified",
              username: "pending_student",
              universityDepartmentId: "ud-1",
              isVerified: false,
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
        return jsonResponse({}, 404);
      }),
    );

    render(
      <MemoryRouter initialEntries={["/rate-university"]}>
        <RateUniversityPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "Academics" }),
    ).toBeVisible();

    const verifyLink = screen.getByRole("link", {
      name: /Verify university email/i,
    });
    expect(verifyLink).toHaveAttribute("href", "/verify-edu");
    expect(document.getElementById("impact-fieldset")).toBeDisabled();
    expect(document.getElementById("rating-preview-banner")).toBeNull();
    expect(screen.queryByText("Confirm and submit")).not.toBeInTheDocument();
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
            pendingReviews: 3,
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

  it("renders WriteReviewPage guest view with posting rules and sign-in prompt", async () => {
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
        return jsonResponse({}, 404);
      }),
    );

    render(
      <MemoryRouter initialEntries={["/write-review"]}>
        <WriteReviewPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "Sign in to write a review" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Sign in to review" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.getAllByText(/Firsthand campus experience/i).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Submit review" })).toBeNull();
  });

  it("validates unselected sentiment and fields, toggles compact rules, persists draft, and preserves text on error", async () => {
    let postCallCount = 0;
    let shouldFailPost = true;

    window.sessionStorage.setItem(
      "uniopinion:reviewDraft:u-draft",
      JSON.stringify({
        title: "Saved draft title",
        content: "Previously typed campus review body.",
        sentiment: "",
        tagIds: ["t-1", "t-inactive"],
      }),
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/auth/me") {
          return jsonResponse({
            user: {
              userId: "u-draft",
              username: "unverified_student",
              universityDepartmentId: "ud-1",
              isVerified: false,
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
            tags: [
              { tagId: "t-1", name: "Academics" },
              { tagId: "t-2", name: "Labs" },
              { tagId: "t-3", name: "Advising" },
            ],
          });
        }
        if (url === "/api/posts" && init?.method === "POST") {
          postCallCount += 1;
          if (shouldFailPost) {
            return jsonResponse({ error: "Too many attempts. Try again later." }, 429);
          }
          return jsonResponse({ postId: "p-new" }, 201);
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/write-review"]}>
        <Routes>
          <Route path="/write-review" element={<WriteReviewPage />} />
          <Route path="/profile" element={<div>Profile Route</div>} />
          <Route path="/posts" element={<div>Feed Route</div>} />
        </Routes>
      </MemoryRouter>,
    );

    // Restores valid draft fields and filters out inactive tag IDs
    const titleInput = await screen.findByLabelText("Headline");
    expect(titleInput).toHaveValue("Saved draft title");
    expect(screen.getByLabelText("Your review")).toHaveValue(
      "Previously typed campus review body.",
    );
    expect(screen.getByLabelText("#Academics")).toBeChecked();
    expect(screen.getByLabelText("Positive")).not.toBeChecked();
    expect(screen.getByRole("link", { name: "Verify university email" })).toHaveAttribute(
      "href",
      "/verify-edu",
    );

    // Compact posting rules starts open and toggles Hide / Show
    const toggleBtn = screen.getByRole("button", { name: "Hide" });
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
    await user.click(toggleBtn);
    expect(screen.getByRole("button", { name: "Show" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    // Submitting without sentiment blocks POST and displays sentiment field error
    await user.click(screen.getByRole("button", { name: "Submit review" }));
    expect(
      await screen.findByText(
        "Select whether this review is positive, neutral, or negative.",
      ),
    ).toBeVisible();
    expect(postCallCount).toBe(0);

    // Max 2 topic tags disables the 3rd tag
    await user.click(screen.getByLabelText("#Labs"));
    expect(screen.getByLabelText("#Advising")).toBeDisabled();

    // Selecting sentiment and hitting a server error preserves typed content
    await user.click(screen.getByLabelText("Negative"));
    await user.click(screen.getByRole("button", { name: "Submit review" }));
    expect(
      await screen.findByText("Too many attempts. Try again later."),
    ).toHaveAttribute("data-state", "error");
    expect(titleInput).toHaveValue("Saved draft title");

    // Clear draft resets fields and sessionStorage
    await user.click(screen.getByRole("button", { name: "Clear draft" }));
    expect(titleInput).toHaveValue("");
    expect(screen.getByLabelText("Your review")).toHaveValue("");
    expect(screen.getByLabelText("Negative")).not.toBeChecked();
    expect(window.sessionStorage.getItem("uniopinion:reviewDraft:u-draft")).toBeNull();

    // Fresh submission succeeds and clears draft
    shouldFailPost = false;
    await user.type(titleInput, "Solid advising sessions");
    await user.type(
      screen.getByLabelText("Your review"),
      "Advisors answered course sequencing questions quickly.",
    );
    await user.click(screen.getByLabelText("Positive"));
    await user.click(screen.getByLabelText("#Academics"));
    await user.click(screen.getByRole("button", { name: "Submit review" }));

    expect(await screen.findByText("Profile Route")).toBeVisible();
    expect(window.sessionStorage.getItem("uniopinion:reviewDraft:u-draft")).toBeNull();
  });

  it("renders ProfilePage intro, stats, status filters, edit gates, and delete confirmation", async () => {
    let myPosts = [
      {
        postId: "p-pending",
        title: "Pending post headline",
        content: "Waiting for admin review in queue.",
        sentiment: "positive",
        status: "pending",
        rejectionReason: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        publishedAt: null,
        university: { universityId: "u-1", name: "BRAC University", shortName: "BRACU" },
        department: { departmentId: "d-1", name: "Computer Science", abbreviation: "CS" },
        tags: [{ tagId: "t-1", name: "Academics" }],
      },
      {
        postId: "p-approved",
        title: "Approved post headline",
        content: "Already live in the public feed.",
        sentiment: "positive",
        status: "published",
        rejectionReason: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        publishedAt: new Date().toISOString(),
        university: { universityId: "u-1", name: "BRAC University", shortName: "BRACU" },
        department: { departmentId: "d-1", name: "Computer Science", abbreviation: "CS" },
        tags: [{ tagId: "t-1", name: "Academics" }],
      },
      {
        postId: "p-rejected",
        title: "Rejected post headline",
        content: "Original text needing clarification.",
        sentiment: "negative",
        status: "rejected",
        rejectionReason: "Please include specific course details.",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        publishedAt: null,
        university: { universityId: "u-1", name: "BRAC University", shortName: "BRACU" },
        department: { departmentId: "d-1", name: "Computer Science", abbreviation: "CS" },
        tags: [{ tagId: "t-1", name: "Academics" }],
      },
      {
        postId: "p-hidden",
        title: "Hidden post headline",
        content: "Hidden by moderator later.",
        sentiment: "neutral",
        status: "hidden",
        rejectionReason: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        publishedAt: new Date().toISOString(),
        university: { universityId: "u-1", name: "BRAC University", shortName: "BRACU" },
        department: { departmentId: "d-1", name: "Computer Science", abbreviation: "CS" },
        tags: [{ tagId: "t-1", name: "Academics" }],
      },
    ];
    let deletedPostId = "";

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
        if (url === "/api/profile/me") {
          return jsonResponse({
            profile: {
              userId: "u-1",
              username: "student1",
              isVerified: true,
              role: "user",
              createdAt: "2025-09-10T00:00:00.000Z",
              university: {
                universityId: "u-1",
                name: "BRAC University",
                shortName: "BRACU",
              },
              department: {
                departmentId: "d-1",
                name: "Computer Science",
                abbreviation: "CS",
              },
              stats: {
                totalPosts: myPosts.length,
                approvedPosts: myPosts.filter((p) => p.status === "published").length,
                pendingPosts: myPosts.filter((p) => p.status === "pending").length,
                rejectedPosts: myPosts.filter((p) => p.status === "rejected").length,
                hiddenPosts: myPosts.filter((p) => p.status === "hidden").length,
                endorsementsReceived: 9,
              },
              hasRatedUniversity: false,
            },
          });
        }
        if (url.startsWith("/api/posts/mine")) {
          const parsedUrl = new URL(url, "http://localhost");
          const statusParam = parsedUrl.searchParams.get("status");
          const filtered = statusParam
            ? myPosts.filter((p) => p.status === statusParam)
            : myPosts;
          return jsonResponse({
            posts: filtered,
            pagination: {
              page: 1,
              totalPages: 1,
              limit: 20,
              total: filtered.length,
            },
          });
        }
        if (url === "/api/posts/p-approved" && init?.method === "DELETE") {
          deletedPostId = "p-approved";
          myPosts = myPosts.filter((p) => p.postId !== "p-approved");
          return jsonResponse({ message: "Review deleted successfully" });
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/profile"]}>
        <Routes>
          <Route path="/profile" element={<ProfilePage />} />
        </Routes>
      </MemoryRouter>,
    );

    // Navbar has no "My posts" link and @student1 links to /profile
    expect(screen.queryByRole("link", { name: "My posts" })).toBeNull();
    expect(
      await screen.findByRole("heading", { level: 1, name: "@student1" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: /@student1/i }),
    ).toHaveAttribute("href", "/profile");

    // Hidden filter tab is not shown
    expect(screen.queryByRole("tab", { name: /Hidden/i })).toBeNull();

    // Intro card and stats render
    expect(screen.getByRole("heading", { level: 2, name: "Intro" })).toBeVisible();
    expect(await screen.findByText("BRAC University (BRACU)")).toBeVisible();
    expect(screen.getByText("Computer Science · CS")).toBeVisible();
    expect(screen.getByText("Rate your university")).toHaveAttribute(
      "href",
      "/rate-university",
    );

    expect(await screen.findByText("Pending approval")).toBeVisible();
    expect(
      screen.getByText("Please include specific course details."),
    ).toBeVisible();

    const pendingCard = screen
      .getByText("Pending post headline")
      .closest("article") as HTMLElement;
    expect(
      within(pendingCard).getByRole("button", { name: "Edit" }),
    ).toBeVisible();
    expect(
      within(pendingCard).getByRole("button", { name: "Delete" }),
    ).toBeVisible();

    const rejectedCard = screen
      .getByText("Rejected post headline")
      .closest("article") as HTMLElement;
    expect(
      within(rejectedCard).getByRole("button", { name: "Edit & resubmit" }),
    ).toBeVisible();

    const approvedCard = screen
      .getByText("Approved post headline")
      .closest("article") as HTMLElement;
    expect(within(approvedCard).queryByRole("button", { name: /Edit/i })).toBeNull();
    expect(
      within(approvedCard).getByRole("button", { name: "Delete" }),
    ).toBeVisible();

    const hiddenCard = screen
      .getByText("Hidden post headline")
      .closest("article") as HTMLElement;
    expect(within(hiddenCard).queryByRole("button", { name: /Edit/i })).toBeNull();
    expect(
      within(hiddenCard).getByRole("button", { name: "Delete" }),
    ).toBeVisible();

    // Filter tab narrows posts to pending only
    await user.click(screen.getByRole("tab", { name: /Pending/i }));
    await waitFor(() => {
      expect(screen.queryByText("Approved post headline")).toBeNull();
    });
    expect(screen.getByText("Pending post headline")).toBeVisible();

    // Switch back to All and delete approved post
    await user.click(screen.getByRole("tab", { name: /All/i }));
    const approvedAfterFilter = (
      await screen.findByText("Approved post headline")
    ).closest("article") as HTMLElement;
    await user.click(
      within(approvedAfterFilter).getByRole("button", { name: "Delete" }),
    );
    const deleteDialog = document.getElementById(
      "profile-post-delete-dialog",
    ) as HTMLElement;
    expect(
      await within(deleteDialog).findByText(
        "Are you sure you want to delete this review? This action cannot be undone.",
      ),
    ).toBeVisible();
    await user.click(
      within(deleteDialog).getByRole("button", { name: "Delete" }),
    );

    await waitFor(() => {
      expect(deletedPostId).toBe("p-approved");
    });
    expect(await screen.findByText("Review deleted successfully.")).toBeVisible();
  });

  it("links author's own @username on PostCard to /profile and keeps other authors non-clickable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/auth/me") {
          return jsonResponse({
            user: {
              userId: "u-self",
              username: "my_handle",
              universityDepartmentId: "ud-1",
              isVerified: true,
              role: "user",
              isProfileComplete: true,
            },
          });
        }
        if (url === "/api/auth/university-departments") {
          return jsonResponse({ universityDepartments: [] });
        }
        if (url === "/api/posts/tags") {
          return jsonResponse({ tags: [] });
        }
        if (url.startsWith("/api/posts")) {
          return jsonResponse({
            posts: [
              {
                postId: "p-own",
                title: "My own campus review",
                content: "Written by the currently signed-in student.",
                sentiment: "positive",
                createdAt: new Date().toISOString(),
                score: 2,
                upvotes: 2,
                downvotes: 0,
                userVote: null,
                isAuthor: true,
                authorUsername: "my_handle",
                authorVerified: true,
                university: { universityId: "u-1", name: "NSU", shortName: "NSU" },
                department: { departmentId: "d-1", name: "CSE", abbreviation: "CSE" },
                tags: [],
              },
              {
                postId: "p-other",
                title: "Another student's review",
                content: "Written by someone else on campus.",
                sentiment: "neutral",
                createdAt: new Date().toISOString(),
                score: 1,
                upvotes: 1,
                downvotes: 0,
                userVote: null,
                isAuthor: false,
                authorUsername: "other_student",
                authorVerified: false,
                university: { universityId: "u-1", name: "NSU", shortName: "NSU" },
                department: { departmentId: "d-1", name: "CSE", abbreviation: "CSE" },
                tags: [],
              },
            ],
            pagination: { page: 1, totalPages: 1, total: 2 },
          });
        }
        return jsonResponse({}, 404);
      }),
    );

    render(
      <MemoryRouter initialEntries={["/posts"]}>
        <Routes>
          <Route path="/posts" element={<PostsPage />} />
          <Route path="/profile" element={<div>Profile Route</div>} />
        </Routes>
      </MemoryRouter>,
    );

    const ownCard = (
      await screen.findByText("My own campus review")
    ).closest("article") as HTMLElement;
    expect(
      within(ownCard).getByRole("link", { name: "@my_handle" }),
    ).toHaveAttribute("href", "/profile");

    const otherCard = screen
      .getByText("Another student's review")
      .closest("article") as HTMLElement;
    expect(
      within(otherCard).queryByRole("link", { name: "@other_student" }),
    ).toBeNull();
    expect(within(otherCard).getByText("@other_student")).toBeVisible();
  });

  it("edits a rejected review in WriteReviewPage with locked sentiment and tags", async () => {
    let patchPayload: Record<string, unknown> | null = null;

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
          return jsonResponse({ universityDepartments: [] });
        }
        if (url === "/api/posts/tags") {
          return jsonResponse({
            tags: [
              { tagId: "t-1", name: "Academics" },
              { tagId: "t-2", name: "Labs" },
            ],
          });
        }
        if (url.startsWith("/api/posts/mine")) {
          return jsonResponse({
            posts: [
              {
                postId: "p-rej",
                title: "Initial rejected title",
                content: "Initial rejected content with enough length.",
                sentiment: "negative",
                status: "rejected",
                rejectionReason: "Explain the grading policy clearly.",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                publishedAt: null,
                university: { universityId: "u-1", name: "BRAC University", shortName: "BRACU" },
                department: { departmentId: "d-1", name: "Computer Science", abbreviation: "CS" },
                tags: [{ tagId: "t-1", name: "Academics" }],
              },
            ],
            pagination: { page: 1, totalPages: 1, limit: 50, total: 1 },
          });
        }
        if (url === "/api/posts/p-rej" && init?.method === "PATCH") {
          patchPayload = JSON.parse(String(init.body)) as Record<string, unknown>;
          return jsonResponse({
            message: "Review updated and sent for admin approval",
          });
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/write-review?edit=p-rej"]}>
        <Routes>
          <Route path="/write-review" element={<WriteReviewPage />} />
          <Route path="/profile" element={<div>Profile Route</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: "Edit review" }),
    ).toBeVisible();
    expect(
      screen.getByText("Explain the grading policy clearly."),
    ).toBeVisible();

    expect(screen.getByLabelText("Negative")).toBeChecked();
    expect(screen.getByLabelText("Negative")).toBeDisabled();
    expect(screen.getByLabelText("Positive")).toBeDisabled();
    expect(screen.getByLabelText("#Academics")).toBeChecked();
    expect(screen.getByLabelText("#Academics")).toBeDisabled();
    expect(screen.getByLabelText("#Labs")).toBeDisabled();

    const titleInput = screen.getByLabelText("Headline");
    const contentInput = screen.getByLabelText("Your review");
    await user.clear(titleInput);
    await user.type(titleInput, "Clarified grading policy review");
    await user.clear(contentInput);
    await user.type(
      contentInput,
      "Updated explanation covering midterm grading rubrics.",
    );
    await user.click(screen.getByRole("button", { name: "Save & resubmit" }));

    await waitFor(() => {
      expect(patchPayload).toEqual({
        title: "Clarified grading policy review",
        content: "Updated explanation covering midterm grading rubrics.",
      });
    });
    expect(await screen.findByText("Profile Route")).toBeVisible();
  });

  it("handles AdminPage Approvals tab approve and reject with optional reason", async () => {
    let pendingPosts = [
      {
        postId: "p-pend-1",
        title: "First pending review",
        content: "Full pending review body number one.",
        sentiment: "positive",
        status: "pending",
        rejectionReason: null,
        authorUserId: "u-1",
        authorUsername: "student1",
        authorUniversityName: "BRAC University",
        authorDepartmentName: "Computer Science",
        authorVerified: true,
        score: 0,
        upvotes: 0,
        downvotes: 0,
        reportsCount: 0,
        createdAt: new Date().toISOString(),
      },
      {
        postId: "p-pend-2",
        title: "Second pending review",
        content: "Full pending review body number two.",
        sentiment: "negative",
        status: "pending",
        rejectionReason: null,
        authorUserId: "u-2",
        authorUsername: "student2",
        authorUniversityName: "BRAC University",
        authorDepartmentName: "Computer Science",
        authorVerified: false,
        score: 0,
        upvotes: 0,
        downvotes: 0,
        reportsCount: 0,
        createdAt: new Date().toISOString(),
      },
    ];
    let approvedId = "";
    let rejectedBody: Record<string, unknown> | null = null;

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
            publishedReviews: 14,
            hiddenReviews: 2,
            pendingReviews: pendingPosts.length,
            pendingReports: 0,
            totalUniversities: 5,
            totalDepartments: 12,
            totalTags: 8,
          });
        }
        if (url.startsWith("/api/admin/reports?")) {
          return jsonResponse({ reports: [], page: 1, totalPages: 1, total: 0 });
        }
        if (url.startsWith("/api/admin/posts?status=pending")) {
          return jsonResponse({
            posts: pendingPosts,
            page: 1,
            totalPages: 1,
            total: pendingPosts.length,
          });
        }
        if (
          url === "/api/admin/posts/p-pend-1/approve" &&
          init?.method === "POST"
        ) {
          approvedId = "p-pend-1";
          pendingPosts = pendingPosts.filter((p) => p.postId !== "p-pend-1");
          return jsonResponse({ message: "Review approved and published" });
        }
        if (
          url === "/api/admin/posts/p-pend-2/reject" &&
          init?.method === "POST"
        ) {
          rejectedBody = JSON.parse(String(init.body)) as Record<string, unknown>;
          pendingPosts = pendingPosts.filter((p) => p.postId !== "p-pend-2");
          return jsonResponse({ message: "Review rejected" });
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
    expect(document.getElementById("kpi-pending-approvals")?.textContent).toBe("2");
    expect(document.getElementById("approvals-tab-badge")?.textContent).toBe("2");

    await user.click(screen.getByRole("tab", { name: /Approvals/i }));
    expect(
      await screen.findByText("Full pending review body number one."),
    ).toBeVisible();
    expect(
      screen.getByText("Full pending review body number two."),
    ).toBeVisible();

    const firstArticle = screen
      .getByText("Full pending review body number one.")
      .closest("article") as HTMLElement;
    await user.click(within(firstArticle).getByRole("button", { name: "Approve" }));
    await waitFor(() => {
      expect(approvedId).toBe("p-pend-1");
    });

    const secondArticle = screen
      .getByText("Full pending review body number two.")
      .closest("article") as HTMLElement;
    await user.click(within(secondArticle).getByRole("button", { name: "Reject" }));
    await user.type(
      await screen.findByLabelText(/Rejection Reason/i),
      "Needs more constructive detail.",
    );
    await user.click(screen.getByRole("button", { name: "Reject review" }));

    await waitFor(() => {
      expect(rejectedBody).toEqual({
        reason: "Needs more constructive detail.",
      });
    });
    expect(await screen.findByText("Review rejected")).toBeVisible();
  });
});
