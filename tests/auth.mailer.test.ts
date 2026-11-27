import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const config = vi.hoisted(() => ({
  api: { platform: "prod" },
  email: {
    resendApiKey: "test-key",
    resendFromAddress: "Chirpy <noreply@example.com>",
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
    config.email.appBaseUrl = "https://chirpy.example";
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const mailer = new AuthMailer();

    await mailer.sendVerificationEmail("student@example.com", "token");

    const request = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(request.html).toContain(
      "https://chirpy.example/complete-profile.html?token=token",
    );
  });

  it("sends a password reset link over HTTPS in production", async () => {
    config.email.appBaseUrl = "https://chirpy.example";
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const mailer = new AuthMailer();

    await mailer.sendPasswordResetEmail("student@example.com", "reset-token");

    const request = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(request.subject).toBe("Reset your Chirpy password");
    expect(request.html).toContain(
      "https://chirpy.example/reset-password.html?token=reset-token",
    );
  });

  it("includes escaped university details on institutional signup verification emails", async () => {
    config.email.appBaseUrl = "https://chirpy.example";
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const mailer = new AuthMailer();

    await mailer.sendVerificationEmail(
      "alice@g.bracu.ac.bd",
      "edu-signup-token",
      "BRAC <University>",
    );

    const request = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(request.html).toContain("BRAC &lt;University&gt;");
    expect(request.html).toContain(
      "https://chirpy.example/complete-profile.html?token=edu-signup-token",
    );
  });

  it("sends an institutional verification link with escaped username and university", async () => {
    config.email.appBaseUrl = "https://chirpy.example";
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    const mailer = new AuthMailer();

    await mailer.sendEduVerificationEmail("alice@g.bracu.ac.bd", "edu-token", {
      username: "student_1",
      universityName: "BRAC & Partners",
    });

    const request = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(request.to).toEqual(["alice@g.bracu.ac.bd"]);
    expect(request.html).toContain("@student_1");
    expect(request.html).toContain("BRAC &amp; Partners");
    expect(request.html).toContain(
      "https://chirpy.example/verify-edu.html?token=edu-token",
    );
  });
});
