export function extractEmailDomain(email) {
  if (typeof email !== "string") return "";
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex === -1) return "";
  return normalized.slice(atIndex + 1).trim();
}

export function hasPlusAlias(email) {
  if (typeof email !== "string") return false;
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex === -1) return false;
  return normalized.slice(0, atIndex).includes("+");
}

export function emailMatchesDomains(email, domains) {
  const emailDomain = extractEmailDomain(email);
  if (!emailDomain || !Array.isArray(domains)) return null;

  let bestMatch = null;
  for (const rawDomain of domains) {
    if (typeof rawDomain !== "string") continue;
    const rootDomain = rawDomain
      .trim()
      .toLowerCase()
      .replace(/^@/, "")
      .replace(/^\*\./, "");
    if (!rootDomain) continue;

    if (
      (emailDomain === rootDomain || emailDomain.endsWith(`.${rootDomain}`)) &&
      (!bestMatch || rootDomain.length > bestMatch.length)
    ) {
      bestMatch = rootDomain;
    }
  }

  return bestMatch;
}

export function matchUniversityByEmail(email, universities) {
  if (!Array.isArray(universities)) return null;

  let bestMatch = null;
  for (const university of universities) {
    const matchedDomain = emailMatchesDomains(email, university.eduMailDomains);
    if (
      matchedDomain &&
      (!bestMatch || matchedDomain.length > bestMatch.matchedDomain.length)
    ) {
      bestMatch = {
        universityId: university.universityId,
        universityName: university.universityName || university.name || "",
        universityShortName:
          university.universityShortName || university.shortName || "",
        matchedDomain,
      };
    }
  }

  return bestMatch;
}

export function formatAcceptedDomains(domains) {
  if (!Array.isArray(domains)) return "";
  const cleaned = domains
    .filter((item) => typeof item === "string")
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
