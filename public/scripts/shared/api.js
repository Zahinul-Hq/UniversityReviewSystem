const API_BASE = (typeof window !== "undefined" && window.__API_BASE__) || "";

function resolveUrl(path) {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return API_BASE ? `${API_BASE.replace(/\/$/, "")}${path}` : path;
}

const credentialsMode = API_BASE ? "include" : "same-origin";

const COMPLETE_PROFILE_PATH = "./complete-profile.html";

function isOnCompleteProfilePage() {
  return (
    typeof window !== "undefined" &&
    window.location.pathname.endsWith("/complete-profile.html")
  );
}

export function redirectIfProfileIncomplete(user) {
  if (user && user.isProfileComplete === false && !isOnCompleteProfilePage()) {
    window.location.replace(COMPLETE_PROFILE_PATH);
    return true;
  }
  return false;
}

export async function guardIncompleteProfile() {
  if (isOnCompleteProfilePage()) return false;
  try {
    const response = await fetch(resolveUrl("/api/auth/me"), {
      method: "GET",
      credentials: credentialsMode,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return false;
    const result = await response.json();
    return redirectIfProfileIncomplete(result.user);
  } catch {
    return false;
  }
}

function handleApiError(response, result, fallbackError) {
  if (
    response.status === 403 &&
    result?.code === "PROFILE_INCOMPLETE" &&
    !isOnCompleteProfilePage()
  ) {
    window.location.replace(COMPLETE_PROFILE_PATH);
  }
  throw new Error(result?.error || fallbackError);
}

export async function postJson(
  path,
  data,
  fallbackError = "The request could not be completed.",
) {
  const response = await fetch(resolveUrl(path), {
    method: "POST",
    credentials: credentialsMode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    handleApiError(response, result, fallbackError);
  }

  return result;
}

export async function getJson(
  path,
  fallbackError = "The request could not be completed.",
) {
  const response = await fetch(resolveUrl(path), {
    method: "GET",
    credentials: credentialsMode,
    headers: { Accept: "application/json" },
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    handleApiError(response, result, fallbackError);
  }

  return result;
}

export async function patchJson(
  path,
  data,
  fallbackError = "The request could not be completed.",
) {
  const response = await fetch(resolveUrl(path), {
    method: "PATCH",
    credentials: credentialsMode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    handleApiError(response, result, fallbackError);
  }

  return result;
}

export async function deleteJson(
  path,
  fallbackError = "The request could not be completed.",
) {
  const response = await fetch(resolveUrl(path), {
    method: "DELETE",
    credentials: credentialsMode,
    headers: { Accept: "application/json" },
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    handleApiError(response, result, fallbackError);
  }

  return result;
}
