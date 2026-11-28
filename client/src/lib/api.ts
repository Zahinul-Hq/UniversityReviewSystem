export type SessionUser = {
  userId: string;
  username: string | null;
  universityDepartmentId: string | null;
  isVerified: boolean;
  role: string;
  isProfileComplete: boolean;
};

export type UniversityDepartmentItem = {
  universityDepartmentId: string;
  universityId: string;
  universityName: string;
  universityShortName: string;
  departmentId: string;
  departmentName: string;
  departmentAbbreviation: string;
  eduMailDomains: string[];
};

export type UniversityDomainEntry = {
  universityId: string;
  universityName: string;
  universityShortName: string;
  eduMailDomains: string[];
};

export type LoginResult = { user: SessionUser };

export type RegisterResult = {
  message?: string;
  matchedUniversity?: { universityName?: string } | null;
};

export type MessageResult = { message: string };

const COMPLETE_PROFILE_PATH = "/complete-profile";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getString(obj: Record<string, unknown>, key: string): string | undefined {
  const value = obj[key];
  return typeof value === "string" ? value : undefined;
}

function isOnCompleteProfilePage(): boolean {
  return window.location.pathname === COMPLETE_PROFILE_PATH;
}

export function parseSessionUser(value: unknown): SessionUser | null {
  if (!isRecord(value) || typeof value.userId !== "string") {
    return null;
  }
  return {
    userId: value.userId,
    username: typeof value.username === "string" ? value.username : null,
    universityDepartmentId:
      typeof value.universityDepartmentId === "string"
        ? value.universityDepartmentId
        : null,
    isVerified: value.isVerified === true,
    role: typeof value.role === "string" ? value.role : "user",
    isProfileComplete: value.isProfileComplete !== false,
  };
}

export function redirectIfProfileIncomplete(user: SessionUser | null): boolean {
  if (user && user.isProfileComplete === false && !isOnCompleteProfilePage()) {
    window.location.replace(COMPLETE_PROFILE_PATH);
    return true;
  }
  return false;
}

async function requestJson<T = Record<string, unknown>>(
  path: string,
  init: RequestInit,
  fallbackError: string,
): Promise<T> {
  const response = await fetch(path, {
    credentials: "same-origin",
    ...init,
  });

  const parsed: unknown = await response.json().catch(() => ({}));
  const body = isRecord(parsed) ? parsed : {};

  if (!response.ok) {
    if (
      response.status === 403 &&
      body.code === "PROFILE_INCOMPLETE" &&
      !isOnCompleteProfilePage()
    ) {
      window.location.replace(COMPLETE_PROFILE_PATH);
    }
    throw new Error(getString(body, "error") || fallbackError);
  }

  return parsed as T;
}

export function getJson<T = Record<string, unknown>>(
  path: string,
  fallbackError = "The request could not be completed.",
): Promise<T> {
  return requestJson<T>(
    path,
    { method: "GET", headers: { Accept: "application/json" } },
    fallbackError,
  );
}

export function postJson<T = Record<string, unknown>>(
  path: string,
  data: unknown,
  fallbackError = "The request could not be completed.",
): Promise<T> {
  return requestJson<T>(
    path,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
    fallbackError,
  );
}

export function patchJson<T = Record<string, unknown>>(
  path: string,
  data: unknown,
  fallbackError = "The request could not be completed.",
): Promise<T> {
  return requestJson<T>(
    path,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    },
    fallbackError,
  );
}

export function deleteJson<T = Record<string, unknown>>(
  path: string,
  fallbackError = "The request could not be completed.",
): Promise<T> {
  return requestJson<T>(
    path,
    { method: "DELETE", headers: { Accept: "application/json" } },
    fallbackError,
  );
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const response = await fetch("/api/auth/me", {
    method: "GET",
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    return null;
  }
  const parsed: unknown = await response.json().catch(() => null);
  return isRecord(parsed) ? parseSessionUser(parsed.user) : null;
}

export async function logoutUser(): Promise<void> {
  await postJson("/api/auth/logout", {}, "Could not log out.");
}

export async function loginUser(
  identifier: string,
  password: string,
): Promise<LoginResult> {
  const body = await postJson<Record<string, unknown>>(
    "/api/auth/login",
    { identifier, password },
    "The request could not be completed.",
  );
  const user = parseSessionUser(body.user);
  if (!user) {
    throw new Error("Unexpected response from server.");
  }
  return { user };
}

export async function registerUser(
  emailAddress: string,
  password: string,
  confirmPassword: string,
): Promise<RegisterResult> {
  const body = await postJson<Record<string, unknown>>(
    "/api/auth/register",
    { emailAddress, password, confirmPassword },
    "The request could not be completed.",
  );
  const matchedRaw = isRecord(body.matchedUniversity) ? body.matchedUniversity : null;
  return {
    message: getString(body, "message"),
    matchedUniversity: matchedRaw
      ? { universityName: getString(matchedRaw, "universityName") }
      : null,
  };
}

export async function resendVerificationEmail(
  emailAddress: string,
): Promise<MessageResult> {
  const body = await postJson<Record<string, unknown>>(
    "/api/auth/resend-email-verification",
    { emailAddress },
    "The verification email could not be sent.",
  );
  return {
    message: getString(body, "message") || "Verification email sent.",
  };
}

export async function getUniversityDepartments(): Promise<UniversityDepartmentItem[]> {
  const response = await fetch("/api/auth/university-departments", {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error("University and department options could not be loaded.");
  }
  const parsed: unknown = await response.json().catch(() => null);
  if (!isRecord(parsed) || !Array.isArray(parsed.universityDepartments)) {
    throw new Error("University and department options could not be loaded.");
  }

  return parsed.universityDepartments
    .filter(isRecord)
    .filter(
      (item) =>
        typeof item.universityDepartmentId === "string" &&
        typeof item.universityId === "string" &&
        typeof item.departmentId === "string",
    )
    .map((item) => ({
      universityDepartmentId: String(item.universityDepartmentId),
      universityId: String(item.universityId),
      universityName: getString(item, "universityName") || "",
      universityShortName: getString(item, "universityShortName") || "",
      departmentId: String(item.departmentId),
      departmentName: getString(item, "departmentName") || "",
      departmentAbbreviation: getString(item, "departmentAbbreviation") || "",
      eduMailDomains: Array.isArray(item.eduMailDomains)
        ? item.eduMailDomains.filter((d): d is string => typeof d === "string")
        : [],
    }));
}

export async function getUniversityCatalog(): Promise<UniversityDomainEntry[]> {
  try {
    const items = await getUniversityDepartments();
    const unique = new Map<string, UniversityDomainEntry>();
    for (const item of items) {
      if (!unique.has(item.universityId)) {
        unique.set(item.universityId, {
          universityId: item.universityId,
          universityName: item.universityName,
          universityShortName: item.universityShortName,
          eduMailDomains: item.eduMailDomains,
        });
      }
    }
    return [...unique.values()];
  } catch {
    return [];
  }
}
