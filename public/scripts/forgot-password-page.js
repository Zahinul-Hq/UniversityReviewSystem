import { postJson } from "./shared/api.js";
import {
  clearFieldError,
  setStatus,
  validateForm,
} from "./shared/form-validation.js";

const PENDING_RESET_EMAIL_KEY = "chirpy:pendingResetEmail";
const PENDING_RESET_MESSAGE_KEY = "chirpy:pendingResetMessage";

const form = document.querySelector("#forgot-password-form");
const emailInput = document.querySelector("#forgot-email");
const submitButton = document.querySelector("#forgot-password-submit");

form.addEventListener("input", (event) => {
  const field = event.target;
  if (!(field instanceof HTMLInputElement)) {
    return;
  }

  if (field.validity.valid) {
    clearFieldError(field);
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!validateForm(form)) return;

  submitButton.disabled = true;
  setStatus(form, "Sending password reset link.");

  const emailAddress = emailInput.value.trim();

  try {
    const result = await postJson(
      "/api/auth/forgot-password",
      { emailAddress },
      "Password reset link could not be sent.",
    );

    try {
      window.sessionStorage.setItem(PENDING_RESET_EMAIL_KEY, emailAddress);
      window.sessionStorage.setItem(
        PENDING_RESET_MESSAGE_KEY,
        result.message ||
          "If an account exists for that email address, a password reset link has been sent.",
      );
    } catch {
      // Proceed to check-reset-email page even if sessionStorage is restricted.
    }

    window.location.assign("./check-reset-email.html");
  } catch (error) {
    setStatus(form, error.message, "error");
  } finally {
    submitButton.disabled = false;
  }
});

async function redirectIfAlreadySignedIn() {
  try {
    const response = await fetch("/api/auth/me", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return;
    const result = await response.json().catch(() => ({}));
    if (result?.user?.isProfileComplete) {
      window.location.replace("./posts.html");
    }
  } catch {
    // Stay on forgot-password page if session check fails.
  }
}

redirectIfAlreadySignedIn();
emailInput?.focus();
