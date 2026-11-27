import { BadRequestError } from "../../api/errors.js";

export type UniversityDomainRecord = {
  universityId: string;
  name: string;
  shortName: string;
  eduMailDomains: readonly string[];
};

export type MatchedUniversity = {
  universityId: string;
  universityName: string;
  universityShortName: string;
  matchedDomain: string;
};

export function extractEmailDomain(normalizedEmail: string): string {
  const atIndex = normalizedEmail.lastIndexOf("@");
  if (atIndex === -1) {
    return "";
  }
  return normalizedEmail.slice(atIndex + 1).trim().toLowerCase();
}

export function hasPlusAlias(normalizedEmail: string): boolean {
  const atIndex = normalizedEmail.lastIndexOf("@");
  if (atIndex === -1) {
    return false;
  }
  const localPart = normalizedEmail.slice(0, atIndex);
  return localPart.includes("+");
}

export function assertNoInstitutionalPlusAlias(normalizedEmail: string): void {
  if (hasPlusAlias(normalizedEmail)) {
    throw new BadRequestError(
      "Institutional email addresses cannot include '+' aliases. Use your base university email address.",
    );
  }
}

export function emailMatchesUniversityDomains(
  normalizedEmail: string,
  eduMailDomains: readonly string[],
): string | null {
  const emailDomain = extractEmailDomain(normalizedEmail);
  if (!emailDomain) {
    return null;
  }

  let bestMatch: string | null = null;

  for (const rawDomain of eduMailDomains) {
    const rootDomain = rawDomain
      .trim()
      .toLowerCase()
      .replace(/^@/, "")
      .replace(/^\*\./, "");
    if (!rootDomain) {
      continue;
    }

    const isExactMatch = emailDomain === rootDomain;
    const isSubdomainMatch = emailDomain.endsWith(`.${rootDomain}`);

    if (
      (isExactMatch || isSubdomainMatch) &&
      (!bestMatch || rootDomain.length > bestMatch.length)
    ) {
      bestMatch = rootDomain;
    }
  }

  return bestMatch;
}

export function matchUniversityByEmail(
  normalizedEmail: string,
  universitiesList: readonly UniversityDomainRecord[],
): MatchedUniversity | null {
  let bestMatch: MatchedUniversity | null = null;

  for (const university of universitiesList) {
    const matchedDomain = emailMatchesUniversityDomains(
      normalizedEmail,
      university.eduMailDomains,
    );
    if (
      matchedDomain &&
      (!bestMatch || matchedDomain.length > bestMatch.matchedDomain.length)
    ) {
      bestMatch = {
        universityId: university.universityId,
        universityName: university.name,
        universityShortName: university.shortName,
        matchedDomain,
      };
    }
  }

  return bestMatch;
}

export function formatAcceptedDomains(
  eduMailDomains: readonly string[],
): string {
  const cleaned = eduMailDomains
    .map((domain) =>
      domain.trim().toLowerCase().replace(/^@/, "").replace(/^\*\./, ""),
    )
    .filter(Boolean)
    .map((domain) => `@${domain}`);

  if (cleaned.length === 0) {
    return "";
  }
  if (cleaned.length === 1) {
    return cleaned[0]!;
  }
  if (cleaned.length === 2) {
    return `${cleaned[0]} or ${cleaned[1]}`;
  }
  return `${cleaned.slice(0, -1).join(", ")}, or ${cleaned[cleaned.length - 1]}`;
}
