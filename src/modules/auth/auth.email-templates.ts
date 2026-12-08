type EmailDetailRow = {
  label: string;
  value: string;
};

type RenderedEmail = {
  subject: string;
  text: string;
  html: string;
};

type EmailLayoutParams = {
  subject: string;
  heading: string;
  intro: string;
  details?: EmailDetailRow[];
  expiryNote: string;
  ctaLabel: string;
  ctaUrl: string;
  safetyNote: string;
};

export type EduVerificationEmailContext = {
  username: string;
  universityName: string;
};

const FONT_STACK =
  "'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderDetailRows(details: EmailDetailRow[]): string {
  const rows = details
    .map(
      ({ label, value }) =>
        `<tr>` +
        `<td style="padding:4px 12px 4px 0;font-size:13px;line-height:1.5;color:#686868;white-space:nowrap;vertical-align:top;">${escapeHtml(label)}</td>` +
        `<td style="padding:4px 0;font-size:13px;line-height:1.5;color:#232323;font-weight:600;word-break:break-word;vertical-align:top;">${escapeHtml(value)}</td>` +
        `</tr>`,
    )
    .join("");

  return (
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 0;background-color:#f3f3f3;border:1px solid #e5e5e5;border-radius:8px;">` +
    `<tr><td style="padding:12px 16px;">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>` +
    `</td></tr>` +
    `</table>`
  );
}

const LINK_EXPIRY_NOTE = "This link expires in 30 minutes.";

function renderEmailHtml(params: EmailLayoutParams): string {
  const safeSubject = escapeHtml(params.subject);
  const safeHeading = escapeHtml(params.heading);
  const safeIntro = escapeHtml(params.intro);
  const safeExpiryNote = escapeHtml(params.expiryNote);
  const safeCtaLabel = escapeHtml(params.ctaLabel);
  const safeCtaUrl = escapeHtml(params.ctaUrl);
  const safeSafetyNote = escapeHtml(params.safetyNote);
  const detailsBlock =
    params.details && params.details.length > 0
      ? renderDetailRows(params.details)
      : "";

  return (
    `<!DOCTYPE html>` +
    `<html lang="en">` +
    `<head>` +
    `<meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<title>${safeSubject}</title>` +
    `</head>` +
    `<body style="margin:0;padding:0;background-color:#f3f3f3;color:#232323;font-family:${FONT_STACK};-webkit-font-smoothing:antialiased;">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f3f3f3;padding:32px 16px;">` +
    `<tr>` +
    `<td align="center">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#ffffff;border:1px solid #e5e5e5;border-radius:12px;">` +
    `<tr>` +
    `<td style="padding:24px 32px 18px;border-bottom:1px solid #e5e5e5;">` +
    `<span style="display:inline-block;width:10px;height:10px;border-radius:999px;background-color:#a1ffcb;vertical-align:middle;margin-right:8px;"></span>` +
    `<span style="font-size:16px;font-weight:700;letter-spacing:-0.02em;color:#232323;vertical-align:middle;">UniOpinion</span>` +
    `</td>` +
    `</tr>` +
    `<tr>` +
    `<td style="padding:28px 32px 32px;">` +
    `<h1 style="margin:0 0 12px;font-size:20px;line-height:1.35;font-weight:600;letter-spacing:-0.02em;color:#232323;">${safeHeading}</h1>` +
    `<p style="margin:0;font-size:15px;line-height:1.6;color:#232323;">${safeIntro}</p>` +
    detailsBlock +
    `<p style="margin:16px 0 0;font-size:14px;line-height:1.5;font-weight:600;color:#232323;">${safeExpiryNote}</p>` +
    `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0 24px;">` +
    `<tr>` +
    `<td style="border-radius:999px;background-color:#232323;">` +
    `<a href="${safeCtaUrl}" style="display:inline-block;padding:12px 24px;font-size:14px;line-height:1.2;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">${safeCtaLabel}</a>` +
    `</td>` +
    `</tr>` +
    `</table>` +
    `<p style="margin:0 0 6px;font-size:13px;line-height:1.5;color:#686868;">If the button does not work, copy and paste this link into your browser:</p>` +
    `<p style="margin:0 0 24px;font-size:13px;line-height:1.5;word-break:break-all;color:#232323;">${safeCtaUrl}</p>` +
    `<div style="padding-top:16px;border-top:1px solid #e5e5e5;">` +
    `<p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#686868;">${safeSafetyNote}</p>` +
    `<p style="margin:0;font-size:12px;line-height:1.5;color:#686868;">UniOpinion</p>` +
    `</div>` +
    `</td>` +
    `</tr>` +
    `</table>` +
    `</td>` +
    `</tr>` +
    `</table>` +
    `</body>` +
    `</html>`
  );
}

export function buildVerificationEmail(
  link: string,
  matchedUniversityName?: string,
): RenderedEmail {
  const safetyNote =
    "If you did not create a UniOpinion account, you can ignore this email.";

  if (matchedUniversityName) {
    const subject = `Verify your ${matchedUniversityName} email for UniOpinion`;
    const heading = "Verify your email and student affiliation";
    const intro =
      "You requested to create a UniOpinion account with your institutional email address. Confirm your email below to complete your registration and verify your student affiliation in one step.";

    return {
      subject,
      text: [
        heading,
        "",
        `You requested to create a UniOpinion account with your institutional email address. Confirm your email below to complete your registration and verify your ${matchedUniversityName} student affiliation in one step:`,
        link,
        "",
        LINK_EXPIRY_NOTE,
        "",
        safetyNote,
        "",
        "UniOpinion",
      ].join("\n"),
      html: renderEmailHtml({
        subject,
        heading,
        intro,
        details: [{ label: "University", value: matchedUniversityName }],
        expiryNote: LINK_EXPIRY_NOTE,
        ctaLabel: "Verify email and complete profile",
        ctaUrl: link,
        safetyNote,
      }),
    };
  }

  const subject = "Verify your UniOpinion email address";
  const heading = "Verify your email address";
  const intro =
    "You requested to create a UniOpinion account using this email address. Please confirm your email address to complete your registration.";

  return {
    subject,
    text: [
      heading,
      "",
      intro,
      link,
      "",
      LINK_EXPIRY_NOTE,
      "",
      safetyNote,
      "",
      "UniOpinion",
    ].join("\n"),
    html: renderEmailHtml({
      subject,
      heading,
      intro,
      expiryNote: LINK_EXPIRY_NOTE,
      ctaLabel: "Verify email address",
      ctaUrl: link,
      safetyNote,
    }),
  };
}

export function buildEduVerificationEmail(
  eduMailAddress: string,
  link: string,
  context: EduVerificationEmailContext,
): RenderedEmail {
  const subject = `Confirm your ${context.universityName} email on UniOpinion`;
  const heading = "Confirm your institutional email";
  const intro =
    "A request was made to link this institutional email address to your UniOpinion account and verify your student affiliation.";
  const safetyNote =
    "If you did not request this verification, you can ignore this email and no changes will be made to your account.";

  return {
    subject,
    text: [
      heading,
      "",
      intro,
      "",
      `Account: @${context.username}`,
      `University: ${context.universityName}`,
      `Email: ${eduMailAddress}`,
      "",
      "Confirm your institutional email by opening this link:",
      link,
      "",
      LINK_EXPIRY_NOTE,
      "",
      safetyNote,
      "",
      "UniOpinion",
    ].join("\n"),
    html: renderEmailHtml({
      subject,
      heading,
      intro,
      details: [
        { label: "Account", value: `@${context.username}` },
        { label: "University", value: context.universityName },
        { label: "Email", value: eduMailAddress },
      ],
      expiryNote: LINK_EXPIRY_NOTE,
      ctaLabel: "Confirm institutional email",
      ctaUrl: link,
      safetyNote,
    }),
  };
}

export function buildPasswordResetEmail(link: string): RenderedEmail {
  const subject = "Reset your UniOpinion password";
  const heading = "Reset your password";
  const intro =
    "We received a request to reset the password for your UniOpinion account. Use the button below to choose a new password.";
  const safetyNote =
    "If you did not request a password reset, you can ignore this email and your password will remain unchanged.";

  return {
    subject,
    text: [
      heading,
      "",
      "We received a request to reset the password for your UniOpinion account. Open this link to choose a new password:",
      link,
      "",
      LINK_EXPIRY_NOTE,
      "",
      safetyNote,
      "",
      "UniOpinion",
    ].join("\n"),
    html: renderEmailHtml({
      subject,
      heading,
      intro,
      expiryNote: LINK_EXPIRY_NOTE,
      ctaLabel: "Reset password",
      ctaUrl: link,
      safetyNote,
    }),
  };
}
