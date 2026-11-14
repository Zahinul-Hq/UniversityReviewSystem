export async function postJson(
  path,
  data,
  fallbackError = "The request could not be completed.",
) {
  const response = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || fallbackError);
  }

  return result;
}

export async function getJson(
  path,
  fallbackError = "The request could not be completed.",
) {
  const response = await fetch(path, {
    method: "GET",
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || fallbackError);
  }

  return result;
}

export async function patchJson(
  path,
  data,
  fallbackError = "The request could not be completed.",
) {
  const response = await fetch(path, {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || fallbackError);
  }

  return result;
}

export async function deleteJson(
  path,
  fallbackError = "The request could not be completed.",
) {
  const response = await fetch(path, {
    method: "DELETE",
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || fallbackError);
  }

  return result;
}
