import { ServiceUnavailableError } from "../../api/errors.js";
import { config } from "../../config.js";
import {
  buildEduVerificationEmail,
  buildPasswordResetEmail,
  buildVerificationEmail,
  type EduVerificationEmailContext,
} from "./auth.email-templates.js";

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
        `The mail was rejected by the email service. Status: ${response.status}`,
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
    const email = buildVerificationEmail(
      verificationUrl.toString(),
      matchedUniversityName,
    );

    await this.sendEmail({
      to: emailAddress,
      subject: email.subject,
      text: email.text,
      html: email.html,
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
    const email = buildEduVerificationEmail(
      eduMailAddress,
      verificationUrl.toString(),
      context,
    );

    await this.sendEmail({
      to: eduMailAddress,
      subject: email.subject,
      text: email.text,
      html: email.html,
      failureMessage:
        "The institutional verification email could not be sent. Please try again.",
    });
  }

  async sendPasswordResetEmail(emailAddress: string, token: string) {
    const { appBaseUrl } = this.getResendConfig();
    const resetUrl = new URL("/reset-password", appBaseUrl);
    resetUrl.searchParams.set("token", token);
    const email = buildPasswordResetEmail(resetUrl.toString());

    await this.sendEmail({
      to: emailAddress,
      subject: email.subject,
      text: email.text,
      html: email.html,
      failureMessage:
        "The password reset email could not be sent. Please try again.",
    });
  }
}

export const authMailer = new AuthMailer();
