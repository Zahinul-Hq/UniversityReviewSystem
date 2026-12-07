import type { UniversityDomainEntry } from "./api";

export type MatchedUniversity = {
  universityId: string;
  universityName: string;
  universityShortName: string;
  matchedDomain: string;
};

export type SignupEmailHint = {
  state: "match" | "personal" | "alias-error";
  text: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PASSWORD_PATTERN = /(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}/;
export const USERNAME_PATTERN = /^(?=.*[A-Za-z])[A-Za-z0-9._]{6,}$/;

export const PLUS_ALIAS_ERROR =
  "Institutional email addresses cannot include '+' aliases. Use your base university email address.";

export function extractEmailDomain(email: string): string {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  return atIndex === -1 ? "" : normalized.slice(atIndex + 1).trim();
}

export function hasPlusAlias(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  return atIndex !== -1 && normalized.slice(0, atIndex).includes("+");
}

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export function emailMatchesDomains(
  email: string,
  domains: readonly string[],
): string | null {
  const emailDomain = extractEmailDomain(email);
  if (!emailDomain) return null;

  let bestMatch: string | null = null;
  for (const rawDomain of domains) {
    const rootDomain = rawDomain
      .trim()
      .toLowerCase()
      .replace(/^@/, "")
      .replace(/^\*\./, "");
    if (!rootDomain) continue;

    const matches =
      emailDomain === rootDomain || emailDomain.endsWith(`.${rootDomain}`);
    if (matches && (!bestMatch || rootDomain.length > bestMatch.length)) {
      bestMatch = rootDomain;
    }
  }
  return bestMatch;
}

export function formatAcceptedDomains(domains: readonly string[]): string {
  const cleaned = domains
    .map((item) =>
      item.trim().toLowerCase().replace(/^@/, "").replace(/^\*\./, ""),
    )
    .filter(Boolean)
    .map((domain) => `@${domain}`);

  if (cleaned.length === 0) return "";
  if (cleaned.length === 1) return cleaned[0];
  if (cleaned.length === 2) return `${cleaned[0]} or ${cleaned[1]}`;
  return `${cleaned.slice(0, -1).join(", ")}, or ${cleaned[cleaned.length - 1]}`;
}

export function matchUniversityByEmail(
  email: string,
  universities: readonly UniversityDomainEntry[],
): MatchedUniversity | null {
  let bestMatch: MatchedUniversity | null = null;

  for (const university of universities) {
    const matchedDomain = emailMatchesDomains(email, university.eduMailDomains);
    if (
      matchedDomain &&
      (!bestMatch || matchedDomain.length > bestMatch.matchedDomain.length)
    ) {
      bestMatch = {
        universityId: university.universityId,
        universityName: university.universityName,
        universityShortName: university.universityShortName,
        matchedDomain,
      };
    }
  }

  return bestMatch;
}

export function getSignupEmailHint(
  rawEmail: string,
  catalog: readonly UniversityDomainEntry[],
  catalogLoaded: boolean,
): SignupEmailHint | null {
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized || !normalized.includes("@")) {
    return null;
  }

  const matched = matchUniversityByEmail(normalized, catalog);
  if (matched) {
    if (hasPlusAlias(normalized)) {
      return { state: "alias-error", text: PLUS_ALIAS_ERROR };
    }
    return {
      state: "match",
      text: `Matches ${matched.universityName} — your account and student affiliation will verify in 1 step.`,
    };
  }

  if (EMAIL_PATTERN.test(normalized) && catalogLoaded) {
    return {
      state: "personal",
      text: "Personal email — you'll enter UniOpinion right away and can verify your university email anytime later.",
    };
  }

  return null;
}

export function validatePasswordPair(
  password: string,
  confirmPassword: string,
  emptyPasswordMsg = "Enter a password.",
  emptyConfirmMsg = "Confirm your password.",
): { password?: string; confirmPassword?: string } {
  const errors: { password?: string; confirmPassword?: string } = {};

  if (!password) {
    errors.password = emptyPasswordMsg;
  } else if (password.length < 8) {
    errors.password = "Use at least 8 characters.";
  } else if (!PASSWORD_PATTERN.test(password)) {
    errors.password =
      "Use at least 8 characters with an uppercase letter, a number, and a special character.";
  }

  if (!confirmPassword) {
    errors.confirmPassword = emptyConfirmMsg;
  } else if (confirmPassword !== password) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}

export function validateLoginFields(values: {
  identifier: string;
  password: string;
}): { identifier?: string; password?: string } {
  const errors: { identifier?: string; password?: string } = {};
  if (!values.identifier.trim()) {
    errors.identifier = "Enter your username or email.";
  }
  if (!values.password) {
    errors.password = "Enter your password.";
  }
  return errors;
}

export function validateSignupFields(
  values: {
    emailAddress: string;
    password: string;
    confirmPassword: string;
  },
  catalog: readonly UniversityDomainEntry[],
): { emailAddress?: string; password?: string; confirmPassword?: string } {
  const errors: {
    emailAddress?: string;
    password?: string;
    confirmPassword?: string;
  } = {
    ...validatePasswordPair(values.password, values.confirmPassword),
  };

  const email = values.emailAddress.trim();
  if (!email) {
    errors.emailAddress = "Enter your email address.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.emailAddress = "Enter an email address with an @ symbol.";
  } else if (matchUniversityByEmail(email, catalog) && hasPlusAlias(email)) {
    errors.emailAddress = PLUS_ALIAS_ERROR;
  }

  return errors;
}

export function formatValidationSummary(errorCount: number): string {
  return `Check ${errorCount} ${errorCount === 1 ? "field" : "fields"}.`;
}
