import { ServiceUnavailableError } from "../../api/errors.js";
import { config } from "../../config.js";

type ResendConfig = {
  apiKey: string;
  fromAddress: string;
  appBaseUrl: URL;
};

type SendEmailParams = {
  to: string;
  subject: string;
  text: string;
  html: string;
  failureMessage: string;
};

type EduVerificationEmailContext = {
  username: string;
  universityName: string;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export class AuthMailer {
  private getResendConfig(): ResendConfig {
    const { resendApiKey, resendFromAddress, appBaseUrl } = config.email;

    if (!resendApiKey || !resendFromAddress || !appBaseUrl) {
      throw new ServiceUnavailableError(
        "Email verification is not configured. Please contact the administrator.",
      );
    }

    let baseUrl: URL;
    try {
      baseUrl = new URL(appBaseUrl);
    } catch {
      throw new ServiceUnavailableError(
        "Email verification has an invalid app base URL configuration.",
      );
    }

    if (!["http:", "https:"].includes(baseUrl.protocol)) {
      throw new ServiceUnavailableError(
        "Email verification requires an HTTP or HTTPS app base URL.",
      );
    }

    if (config.api.platform === "prod" && baseUrl.protocol !== "https:") {
      throw new ServiceUnavailableError(
        "Email verification requires an HTTPS app base URL in production.",
      );
    }

    return {
      apiKey: resendApiKey,
      fromAddress: resendFromAddress,
      appBaseUrl: baseUrl,
    };
  }

  assertConfigured() {
    this.getResendConfig();
  }

  private async sendEmail(params: SendEmailParams) {
    const { apiKey, fromAddress } = this.getResendConfig();

    let response: Response;
    try {
      response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(10_000),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.to],
          subject: params.subject,
          text: params.text,
          html: params.html,
        }),
      });
    } catch {
      throw new ServiceUnavailableError(params.failureMessage);
    }

    if (!response.ok) {
      console.error(
        `Resend rejected an email request with status ${response.status}`,
      );
      throw new ServiceUnavailableError(params.failureMessage);
    }
  }

  async sendVerificationEmail(
    emailAddress: string,
    token: string,
    matchedUniversityName?: string,
  ) {
    const { appBaseUrl } = this.getResendConfig();
    const verificationUrl = new URL("/complete-profile", appBaseUrl);
    verificationUrl.searchParams.set("token", token);
    const link = verificationUrl.toString();

    const safeUniversityName = matchedUniversityName
      ? escapeHtml(matchedUniversityName)
      : "";
    const text = matchedUniversityName
      ? `Verify your email address and ${matchedUniversityName} student affiliation in one step by opening this link: ${link}\n\nThe link expires in 30 minutes. If you did not create this account, you can ignore this email.`
      : `Verify your email address by opening this link: ${link}\n\nThe link expires in 30 minutes. If you did not create this account, you can ignore this email.`;
    const html = matchedUniversityName
      ? `<p>Verify your email address to finish creating your UniOpinion account and confirm your <strong>${safeUniversityName}</strong> student affiliation in one step.</p><p><a href="${link}">Verify email and complete profile</a></p><p>This link expires in 30 minutes. If you did not create this account, you can ignore this email.</p>`
      : `<p>Verify your email address to finish creating your UniOpinion account.</p><p><a href="${link}">Verify email address</a></p><p>This link expires in 30 minutes. If you did not create this account, you can ignore this email.</p>`;

    await this.sendEmail({
      to: emailAddress,
      subject: "Verify your UniOpinion email address",
      text,
      html,
      failureMessage:
        "The verification email could not be sent. Please try again.",
    });
  }

  async sendEduVerificationEmail(
    eduMailAddress: string,
    token: string,
    context: EduVerificationEmailContext,
  ) {
    const { appBaseUrl } = this.getResendConfig();
    const verificationUrl = new URL("/verify-edu", appBaseUrl);
    verificationUrl.searchParams.set("token", token);
    const link = verificationUrl.toString();

    const safeUsername = escapeHtml(context.username);
    const safeUniversityName = escapeHtml(context.universityName);

    await this.sendEmail({
      to: eduMailAddress,
      subject: `Verify your ${context.universityName} email on UniOpinion`,
      text: `Confirm linking ${eduMailAddress} to your UniOpinion account (@${context.username}) for ${context.universityName} by opening this link: ${link}\n\nThe link expires in 30 minutes. If you did not request this verification, you can safely ignore this email.`,
      html: `<p>Confirm linking this institutional email to UniOpinion account <strong>@${safeUsername}</strong> for <strong>${safeUniversityName}</strong>.</p><p><a href="${link}">Confirm institutional email</a></p><p>This link expires in 30 minutes. If you did not request this verification, you can safely ignore this email.</p>`,
      failureMessage:
        "The institutional verification email could not be sent. Please try again.",
    });
  }

  async sendPasswordResetEmail(emailAddress: string, token: string) {
    const { appBaseUrl } = this.getResendConfig();
    const resetUrl = new URL("/reset-password", appBaseUrl);
    resetUrl.searchParams.set("token", token);
    const link = resetUrl.toString();

    await this.sendEmail({
      to: emailAddress,
      subject: "Reset your UniOpinion password",
      text: `Reset your UniOpinion password by opening this link: ${link}\n\nThe link expires in 30 minutes. If you did not request a password reset, you can ignore this email.`,
      html: `<p>Reset your UniOpinion password using the link below.</p><p><a href="${link}">Reset password</a></p><p>This link expires in 30 minutes. If you did not request a password reset, you can ignore this email.</p>`,
      failureMessage:
        "The password reset email could not be sent. Please try again.",
    });
  }
}

export const authMailer = new AuthMailer();
