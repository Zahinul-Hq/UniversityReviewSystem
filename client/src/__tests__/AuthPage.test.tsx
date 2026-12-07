import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthPage } from "../pages/AuthPage";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderAuthPage() {
  return render(
    <MemoryRouter>
      <AuthPage />
    </MemoryRouter>,
  );
}

describe("AuthPage", () => {
  const replaceMock = vi.fn();
  const assignMock = vi.fn();

  beforeEach(() => {
    window.history.replaceState(null, "", "/");
    window.sessionStorage.clear();
    replaceMock.mockReset();
    assignMock.mockReset();

    vi.stubGlobal("scrollTo", vi.fn());
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        ...window.location,
        pathname: "/",
        search: "",
        hash: "",
        replace: replaceMock,
        assign: assignMock,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("switches between Login and Signup tabs via click and keyboard arrows", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/auth/me") return jsonResponse({ error: "Unauthorized" }, 401);
        if (url === "/api/auth/university-departments") {
          return jsonResponse({ universityDepartments: [] });
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    renderAuthPage();

    const loginTab = screen.getByRole("tab", { name: "Log in" });
    const signupTab = screen.getByRole("tab", { name: "Create account" });

    expect(loginTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { name: "Sign in to your account" })).toBeVisible();

    await user.click(signupTab);
    expect(signupTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { name: "Create your account" })).toBeVisible();

    await user.keyboard("{ArrowLeft}");
    expect(loginTab).toHaveAttribute("aria-selected", "true");
    expect(loginTab).toHaveFocus();

    await user.keyboard("{ArrowRight}");
    expect(signupTab).toHaveAttribute("aria-selected", "true");
    expect(signupTab).toHaveFocus();
  });

  it("shows password reset banner when ?reset=success is present", async () => {
    Object.defineProperty(window.location, "search", {
      configurable: true,
      value: "?reset=success",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ error: "Unauthorized" }, 401)),
    );

    renderAuthPage();

    const status = await screen.findByText(
      "Your password has been reset. Sign in with your new password.",
    );
    expect(status).toHaveAttribute("data-state", "success");
    expect(screen.getByLabelText("Username or email")).toHaveFocus();
  });

  it("validates login fields, reveals resend on unverified email error, and resends verification", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/auth/me") return jsonResponse({ error: "Unauthorized" }, 401);
      if (url === "/api/auth/login") {
        return jsonResponse(
          { error: "Please verify your email address before logging in." },
          403,
        );
      }
      if (url === "/api/auth/resend-email-verification") {
        return jsonResponse({ message: "Verification link sent." }, 200);
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    renderAuthPage();

    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(screen.getByText("Check 2 fields.")).toHaveAttribute("data-state", "error");
    expect(screen.getByLabelText("Username or email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Username or email")).toHaveFocus();

    await user.type(screen.getByLabelText("Username or email"), "student@example.com");
    const loginPanel = screen.getByRole("tabpanel", { name: "Log in" });
    await user.type(within(loginPanel).getByLabelText("Password"), "Secret123!");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(
      await screen.findByText("Please verify your email address before logging in."),
    ).toHaveAttribute("data-state", "error");

    const resendBtn = screen.getByRole("button", { name: "Resend verification email" });
    expect(resendBtn).toBeVisible();

    await user.click(resendBtn);
    expect(await screen.findByText("Verification link sent.")).toHaveAttribute(
      "data-state",
      "success",
    );
  });

  it("matches institutional domains, blocks + aliases, and saves sessionStorage on signup", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "/api/auth/me") return jsonResponse({ error: "Unauthorized" }, 401);
      if (url === "/api/auth/university-departments") {
        return jsonResponse({
          universityDepartments: [
            {
              universityDepartmentId: "ud-bracu-cs",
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
      if (url === "/api/auth/register") {
        return jsonResponse({
          message: "Verification email dispatched.",
          matchedUniversity: { universityName: "BRAC University" },
        });
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    renderAuthPage();

    await user.click(screen.getByRole("tab", { name: "Create account" }));

    const signupPanel = screen.getByRole("tabpanel", { name: "Create account" });
    const emailInput = within(signupPanel).getByLabelText("Email address");
    const passwordInput = within(signupPanel).getByLabelText("Password");
    const confirmInput = within(signupPanel).getByLabelText("Confirm password");

    await user.type(emailInput, "alice+tag@g.bracu.ac.bd");
    expect(
      await screen.findByText(
        "Institutional email addresses cannot include '+' aliases. Use your base university email address.",
      ),
    ).toBeVisible();

    await user.clear(emailInput);
    await user.type(emailInput, "alice@g.bracu.ac.bd");
    const hint = await screen.findByText(
      "Matches BRAC University — your account and student affiliation will verify in 1 step.",
    );
    expect(hint).toHaveAttribute("data-state", "match");

    await user.type(passwordInput, "StrongPass1!");
    await user.type(confirmInput, "Mismatch1!");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText("Passwords do not match.")).toBeVisible();

    await user.clear(confirmInput);
    await user.type(confirmInput, "StrongPass1!");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(assignMock).toHaveBeenCalledWith("/check-email");
    });
    expect(window.sessionStorage.getItem("uniopinion:pendingSignupEmail")).toBe(
      "alice@g.bracu.ac.bd",
    );
    expect(window.sessionStorage.getItem("uniopinion:pendingSignupUniversity")).toBe(
      "BRAC University",
    );
  });

  it("redirects authenticated users and incomplete profiles from /api/auth/me", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          user: {
            userId: "u-1",
            username: null,
            universityDepartmentId: null,
            isVerified: false,
            role: "user",
            isProfileComplete: false,
          },
        }),
      ),
    );

    renderAuthPage();

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/complete-profile");
    });
  });

  it("toggles mobile nav menu aria-expanded state and closes on Escape", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ error: "Unauthorized" }, 401)),
    );

    const user = userEvent.setup();
    renderAuthPage();

    const menuButton = screen.getByRole("button", { name: "Menu" });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");

    await user.click(menuButton);
    expect(menuButton).toHaveAttribute("aria-expanded", "true");

    await user.keyboard("{Escape}");
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
  });

  it("omits the old verification statement section, renders mobile trust strip and step progress, and renders compact footer links", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/auth/me") return jsonResponse({ error: "Unauthorized" }, 401);
        if (url === "/api/auth/university-departments") {
          return jsonResponse({ universityDepartments: [] });
        }
        return jsonResponse({}, 404);
      }),
    );

    const user = userEvent.setup();
    renderAuthPage();

    expect(
      screen.queryByRole("heading", {
        name: "One step with university email, or verify later",
      }),
    ).not.toBeInTheDocument();

    expect(screen.getByText("Anonymous")).toBeInTheDocument();
    expect(screen.getByText("Community-Driven")).toBeInTheDocument();
    expect(screen.getByText("Verified")).toBeInTheDocument();

    const footer = screen.getByRole("contentinfo", { name: "Site footer" });
    expect(within(footer).getByRole("link", { name: "About UniOpinion" })).toHaveAttribute(
      "href",
      "/about",
    );
    expect(within(footer).getByRole("link", { name: "Community rules" })).toHaveAttribute(
      "href",
      "/rules",
    );
    expect(within(footer).getByRole("link", { name: "Verification rules" })).toHaveAttribute(
      "href",
      "/rules#verification",
    );
    expect(within(footer).getByRole("link", { name: "Privacy policy" })).toHaveAttribute(
      "href",
      "/privacy",
    );
    expect(within(footer).getByRole("link", { name: "Terms of service" })).toHaveAttribute(
      "href",
      "/terms",
    );

    await user.click(screen.getByRole("tab", { name: "Create account" }));

    const progress = screen.getByRole("progressbar", { name: "Registration steps" });
    expect(progress).toHaveAttribute("aria-valuenow", "1");
    expect(progress).toHaveAttribute("aria-valuemax", "3");
    expect(screen.getByText("Step 1 of 3 · Register email")).toBeVisible();
    expect(screen.getByText("30 min link")).toBeVisible();
  });
});
