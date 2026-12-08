import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Navbar } from "../components/Navbar";
import type { SessionUser } from "../lib/api";

const UNVERIFIED_USER: SessionUser = {
  userId: "u-unverified",
  username: "Ting_tong",
  universityDepartmentId: "ud-1",
  isVerified: false,
  role: "user",
  isProfileComplete: true,
};

const VERIFIED_USER: SessionUser = {
  userId: "u-verified",
  username: "zahinul06",
  universityDepartmentId: "ud-1",
  isVerified: true,
  role: "user",
  isProfileComplete: true,
};

const ADMIN_USER: SessionUser = {
  userId: "u-admin",
  username: "zahin_admin",
  universityDepartmentId: "ud-1",
  isVerified: true,
  role: "admin",
  isProfileComplete: true,
};

function renderNavbar(
  props: Parameters<typeof Navbar>[0],
  initialEntry = "/university-reviews",
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Navbar {...props} />
    </MemoryRouter>,
  );
}

describe("Navbar redesign", () => {
  it("renders guest actions and opens/closes the responsive navigation drawer", async () => {
    const user = userEvent.setup();
    renderNavbar({ active: "ratings", user: null, showSessionActions: true });

    const desktopNav = screen.getByRole("navigation", { name: "Main" });
    expect(
      within(desktopNav).getByRole("link", { name: "Reviews" }),
    ).toHaveAttribute("href", "/posts");
    expect(
      within(desktopNav).getByRole("link", { name: "Ratings" }),
    ).toHaveAttribute("aria-current", "page");
    expect(within(desktopNav).queryByRole("link", { name: "Admin" })).toBeNull();

    const mobileBar = screen.getByRole("navigation", {
      name: "Mobile quick navigation",
    });
    expect(
      within(mobileBar).getByRole("link", { name: "Rate university" }),
    ).toHaveAttribute("href", "/rate-university");

    expect(
      screen.getByRole("link", { name: "Create account" }),
    ).toHaveAttribute("href", "/#signup");
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.queryByRole("link", { name: "Get verified" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Log out" })).toBeNull();

    const menuButton = within(mobileBar).getByRole("button", { name: "Menu" });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");

    await user.click(menuButton);
    expect(menuButton).toHaveAttribute("aria-expanded", "true");

    const drawer = screen.getByRole("dialog", { name: "Navigation menu" });
    expect(
      within(drawer).getByRole("link", { name: "Create account" }),
    ).toHaveAttribute("href", "/#signup");
    expect(within(drawer).getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(
      within(drawer).getByRole("link", { name: "Rate university" }),
    ).toHaveAttribute("href", "/rate-university");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).toBeNull();
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
  });

  it("shows Get verified for unverified students and hides it on /verify-edu", async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();

    const { unmount } = renderNavbar(
      {
        active: "posts",
        user: UNVERIFIED_USER,
        showSessionActions: true,
        onLogout,
      },
      "/posts",
    );

    expect(
      screen.getByRole("link", { name: "Get verified" }),
    ).toHaveAttribute("href", "/verify-edu");
    expect(
      screen.getByRole("link", { name: /@Ting_tong/i }),
    ).toHaveAttribute("href", "/profile");
    expect(screen.queryByLabelText("Verified student")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Log out" }));
    expect(onLogout).toHaveBeenCalledTimes(1);

    unmount();

    renderNavbar(
      {
        user: UNVERIFIED_USER,
        showSessionActions: true,
      },
      "/verify-edu",
    );

    expect(screen.queryByRole("link", { name: "Get verified" })).toBeNull();
    expect(
      screen.getByRole("link", { name: /@Ting_tong/i }),
    ).toHaveAttribute("href", "/profile");

    await user.click(screen.getByRole("button", { name: "Menu" }));
    const drawer = screen.getByRole("dialog", { name: "Navigation menu" });
    expect(
      within(drawer).queryByRole("link", { name: "Get verified" }),
    ).toBeNull();
    expect(
      within(drawer).getByRole("link", { name: /@Ting_tong/i }),
    ).toBeVisible();
  });

  it("renders verified badge, marks Rate university active on /rate-university, and marks profile active on /profile", () => {
    const { unmount } = renderNavbar(
      {
        user: VERIFIED_USER,
        showSessionActions: true,
      },
      "/rate-university",
    );

    expect(screen.queryByRole("link", { name: "Get verified" })).toBeNull();
    expect(screen.getByLabelText("Verified student")).toBeVisible();

    const rateLinks = screen.getAllByRole("link", { name: "Rate university" });
    expect(rateLinks.length).toBeGreaterThanOrEqual(1);
    for (const link of rateLinks) {
      expect(link).toHaveAttribute("aria-current", "page");
    }

    unmount();

    renderNavbar(
      {
        active: "profile",
        user: VERIFIED_USER,
        showSessionActions: true,
      },
      "/profile",
    );

    expect(
      screen.getByRole("link", { name: /@zahinul06/i }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("shows Admin link in desktop nav and responsive drawer for admin users", async () => {
    const user = userEvent.setup();
    renderNavbar(
      {
        active: "admin",
        user: ADMIN_USER,
        showSessionActions: true,
      },
      "/admin",
    );

    const desktopNav = screen.getByRole("navigation", { name: "Main" });
    expect(
      within(desktopNav).getByRole("link", { name: "Admin" }),
    ).toHaveAttribute("aria-current", "page");

    await user.click(
      screen.getByRole("button", { name: "Open navigation menu" }),
    );
    const drawer = screen.getByRole("dialog", { name: "Navigation menu" });
    expect(within(drawer).getByRole("link", { name: "Admin" })).toHaveAttribute(
      "href",
      "/admin",
    );
  });

  it("keeps AuthPage (showSessionActions=false) focused and preserves step variant", () => {
    const { unmount } = renderNavbar({ skipHref: "#top" }, "/");

    expect(screen.queryByRole("link", { name: "Rate university" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Create account" })).toBeNull();
    expect(screen.getByRole("button", { name: "Menu" })).toBeVisible();

    unmount();

    renderNavbar(
      {
        variant: "step",
        stepLabel: "Step 2 of 3",
        stepAction: <a href="/">Back to sign in</a>,
      },
      "/check-email",
    );

    expect(screen.getByText("Step 2 of 3")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Back to sign in" }),
    ).toHaveAttribute("href", "/");
    expect(screen.queryByRole("navigation", { name: "Main" })).toBeNull();
  });

  it("avoids system.css .grid collisions and conflicting unprefixed hidden/display classes across all states", () => {
    const cases: Array<SessionUser | null> = [
      null,
      UNVERIFIED_USER,
      VERIFIED_USER,
      ADMIN_USER,
    ];

    for (const sessionUser of cases) {
      const { container, unmount } = renderNavbar(
        { active: "posts", user: sessionUser, showSessionActions: true },
        "/posts",
      );

      const mobileBar = screen.getByRole("navigation", {
        name: "Mobile quick navigation",
      });
      expect(mobileBar.classList.contains("grid")).toBe(false);
      expect(mobileBar.classList.contains("flex")).toBe(true);

      for (const el of container.querySelectorAll("[class]")) {
        if (el.classList.contains("hidden")) {
          expect(el.classList.contains("inline-flex")).toBe(false);
          expect(el.classList.contains("flex")).toBe(false);
          expect(el.classList.contains("block")).toBe(false);
        }
      }

      unmount();
    }
  });
});
