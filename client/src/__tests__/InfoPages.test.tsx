import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AboutPage } from "../pages/AboutPage";
import { PrivacyPage } from "../pages/PrivacyPage";
import { RulesPage } from "../pages/RulesPage";
import { TermsPage } from "../pages/TermsPage";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Informational and legal pages", () => {
  beforeEach(() => {
    vi.stubGlobal("scrollTo", vi.fn());
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ error: "Unauthorized" }, 401)),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders AboutPage with main heading, sections, and compact footer", () => {
    render(
      <MemoryRouter initialEntries={["/about"]}>
        <AboutPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Honest university reviews, structured by campus experience",
      }),
    ).toBeVisible();
    const article = screen.getByRole("article");
    expect(within(article).getByRole("link", { name: "Verification rules" })).toHaveAttribute(
      "href",
      "/rules#verification",
    );
    expect(screen.getByRole("contentinfo", { name: "Site footer" })).toBeVisible();
  });

  it("renders RulesPage with POSTING_RULES and #verification section", () => {
    render(
      <MemoryRouter initialEntries={["/rules#verification"]}>
        <RulesPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Community & verification rules",
      }),
    ).toBeVisible();
    expect(screen.getByText("Firsthand campus experience")).toBeVisible();
    expect(screen.getByText("No harassment or private info")).toBeVisible();
    expect(document.getElementById("verification")).not.toBeNull();
    expect(screen.getByText("Verified university affiliation")).toBeVisible();
  });

  it("renders PrivacyPage with privacy sections and contact", () => {
    render(
      <MemoryRouter initialEntries={["/privacy"]}>
        <PrivacyPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Privacy policy" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { level: 2, name: "Information we collect" }),
    ).toBeVisible();
    const footer = screen.getByRole("contentinfo", { name: "Site footer" });
    expect(within(footer).getByText("support@uniopinion.example")).toBeVisible();
  });

  it("renders TermsPage with terms sections and link to community rules", () => {
    render(
      <MemoryRouter initialEntries={["/terms"]}>
        <TermsPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Terms of service" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { level: 2, name: "Accounts & eligibility" }),
    ).toBeVisible();
    expect(screen.getByRole("contentinfo", { name: "Site footer" })).toBeVisible();
  });
});
