import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const config = vi.hoisted(() => ({
  api: { platform: "prod" },
  email: {
    resendApiKey: "test-key",
    resendFromAddress: "UniOpinion <noreply@example.com>",
    appBaseUrl: "http://localhost:8080",
  },
}));

vi.mock("../src/config.js", () => ({ config }));

import { AuthMailer } from "../src/modules/auth/auth.mailer.js";

describe("AuthMailer", () => {
  beforeEach(() => {
    config.api.platform = "prod";
    config.email.appBaseUrl = "http://localhost:8080";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("requires HTTPS verification links in production", () => {
    const mailer = new AuthMailer();

    expect(() => mailer.assertConfigured()).toThrow(
      "Email verification requires an HTTPS app base URL in production.",
    );
  });

  it("sends a verification link over HTTPS in production", async () => {
    config.email.appBaseUrl = "https://uniopinion.example";
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const mailer = new AuthMailer();

    await mailer.sendVerificationEmail("student@example.com", "token");

    const request = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(request.subject).toBe("Verify your UniOpinion email address");
    expect(request.html).toContain("<!DOCTYPE html>");
    expect(request.html).toContain("Verify email address");
    expect(request.html.indexOf("This link expires in 30 minutes.")).toBeGreaterThan(
      -1,
    );
    expect(request.html.indexOf("This link expires in 30 minutes.")).toBeLessThan(
      request.html.indexOf("Verify email address</a>"),
    );
    expect(request.html).toContain(
      "https://uniopinion.example/complete-profile?token=token",
    );
    expect(request.text).toContain("This link expires in 30 minutes.");
    expect(request.text).toContain(
      "https://uniopinion.example/complete-profile?token=token",
    );
  });

  it("sends a password reset link over HTTPS in production", async () => {
    config.email.appBaseUrl = "https://uniopinion.example";
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const mailer = new AuthMailer();

    await mailer.sendPasswordResetEmail("student@example.com", "reset-token");

    const request = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(request.subject).toBe("Reset your UniOpinion password");
    expect(request.html).toContain("<!DOCTYPE html>");
    expect(request.html).toContain("Reset password");
    expect(request.html).toContain(
      "https://uniopinion.example/reset-password?token=reset-token",
    );
    expect(request.text).toContain(
      "https://uniopinion.example/reset-password?token=reset-token",
    );
  });

  it("includes escaped university details on institutional signup verification emails", async () => {
    config.email.appBaseUrl = "https://uniopinion.example";
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const mailer = new AuthMailer();

    await mailer.sendVerificationEmail(
      "alice@g.bracu.ac.bd",
      "edu-signup-token",
      "BRAC <University>",
    );

    const request = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(request.subject).toBe(
      "Verify your BRAC <University> email for UniOpinion",
    );
    expect(request.html).toContain("BRAC &lt;University&gt;");
    expect(request.html).not.toContain("BRAC <University>");
    expect(request.html).toContain(
      "https://uniopinion.example/complete-profile?token=edu-signup-token",
    );
    expect(request.text).toContain("BRAC <University>");
  });

  it("sends an institutional verification link with escaped username and university", async () => {
    config.email.appBaseUrl = "https://uniopinion.example";
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const mailer = new AuthMailer();

    await mailer.sendEduVerificationEmail("alice@g.bracu.ac.bd", "edu-token", {
      username: "student_1",
      universityName: "BRAC & Partners",
    });

    const request = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(request.to).toEqual(["alice@g.bracu.ac.bd"]);
    expect(request.subject).toBe(
      "Confirm your BRAC & Partners email on UniOpinion",
    );
    expect(request.html).toContain("@student_1");
    expect(request.html).toContain("BRAC &amp; Partners");
    expect(request.html).toContain("alice@g.bracu.ac.bd");
    expect(request.html).toContain(
      "https://uniopinion.example/verify-edu?token=edu-token",
    );
    expect(request.text).toContain("Account: @student_1");
    expect(request.text).toContain("University: BRAC & Partners");
    expect(request.text).toContain("Email: alice@g.bracu.ac.bd");
  });
});
