import { postJson } from "./shared/api.js";
import {
  clearFieldError,
  setStatus,
  validateForm,
} from "./shared/form-validation.js";

const PENDING_RESET_TOKEN_KEY = "chirpy:pendingResetToken";
const PENDING_RESET_EMAIL_KEY = "chirpy:pendingResetEmail";
const PENDING_RESET_MESSAGE_KEY = "chirpy:pendingResetMessage";

const gatePanel = document.querySelector("#reset-gate");
const gateTitle = document.querySelector("#reset-gate-title");
const gateStatus = document.querySelector("#reset-gate-status");
const gateActions = document.querySelector("#reset-gate-actions");
const workspace = document.querySelector("#reset-password-workspace");
const form = document.querySelector("#reset-password-form");
const passwordInput = document.querySelector("#reset-new-password");
const confirmPasswordInput = document.querySelector("#reset-confirm-password");
const submitButton = document.querySelector("#reset-password-submit");
const cancelButton = document.querySelector("#reset-password-cancel");

let activeResetToken = "";

function readStoredToken() {
  try {
    return window.sessionStorage.getItem(PENDING_RESET_TOKEN_KEY)?.trim() || "";
  } catch {
    return "";
  }
}

function saveStoredToken(token) {
  try {
    window.sessionStorage.setItem(PENDING_RESET_TOKEN_KEY, token);
  } catch {
    // Ignore storage errors in restricted browser modes; in-memory token still works.
  }
}

function clearStoredResetState() {
  activeResetToken = "";
  try {
    window.sessionStorage.removeItem(PENDING_RESET_TOKEN_KEY);
    window.sessionStorage.removeItem(PENDING_RESET_EMAIL_KEY);
    window.sessionStorage.removeItem(PENDING_RESET_MESSAGE_KEY);
  } catch {
    // Ignore storage errors in restricted browser modes.
  }
}

function syncPasswordMatch() {
  if (!confirmPasswordInput.value) {
    confirmPasswordInput.setCustomValidity("");
    return;
  }

  confirmPasswordInput.setCustomValidity(
    confirmPasswordInput.value !== passwordInput.value
      ? "Passwords do not match."
      : "",
  );
}

function showGateError(title, message) {
  gatePanel.hidden = false;
  workspace.hidden = true;
  cancelButton.hidden = true;
  gateTitle.textContent = title;
  gateStatus.textContent = message;
  gateStatus.dataset.state = "error";
  gateActions.hidden = false;
}

function showResetForm() {
  gatePanel.hidden = true;
  workspace.hidden = false;
  cancelButton.hidden = false;
  passwordInput.focus();
}

form.addEventListener("input", (event) => {
  const field = event.target;
  if (!(field instanceof HTMLInputElement)) {
    return;
  }

  if (field === passwordInput || field === confirmPasswordInput) {
    syncPasswordMatch();
    if (confirmPasswordInput.validity.valid) {
      clearFieldError(confirmPasswordInput);
    }
  }

  if (field.validity.valid) {
    clearFieldError(field);
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  syncPasswordMatch();
  if (!validateForm(form)) return;

  if (!activeResetToken) {
    showGateError(
      "Reset link expired or missing",
      "Your password reset link is no longer active. Request a new link to continue.",
    );
    return;
  }

  submitButton.disabled = true;
  setStatus(form, "Updating your password.");

  try {
    await postJson(
      "/api/auth/reset-password",
      {
        token: activeResetToken,
        password: passwordInput.value,
        confirmPassword: confirmPasswordInput.value,
      },
      "Password could not be updated.",
    );
    clearStoredResetState();
    setStatus(form, "Password updated. Redirecting to sign in.", "success");
    window.location.replace("./index.html?reset=success");
  } catch (error) {
    if (/reset (link|token)/i.test(error.message)) {
      clearStoredResetState();
      showGateError("Reset link expired or invalid", error.message);
      return;
    }

    setStatus(form, error.message, "error");
    submitButton.disabled = false;
  }
});

cancelButton.addEventListener("click", () => {
  clearStoredResetState();
  window.location.replace("./index.html");
});

async function initialize() {
  const params = new URLSearchParams(window.location.search);
  const urlToken = params.get("token")?.trim() || "";

  if (urlToken) {
    window.history.replaceState(null, "", window.location.pathname);
    saveStoredToken(urlToken);
  }

  const token = urlToken || readStoredToken();

  if (token) {
    gateTitle.textContent = "Checking your reset link";
    gateStatus.textContent =
      "Please wait while we check your link and load your password form.";

    try {
      await postJson(
        "/api/auth/verify-reset-token",
        { token },
        "Password reset link is invalid or expired.",
      );
      activeResetToken = token;
      showResetForm();
      return;
    } catch (error) {
      clearStoredResetState();
      showGateError("Reset link expired or invalid", error.message);
      return;
    }
  }

  showGateError(
    "Reset link required",
    "Open the password reset link from your email within 30 minutes of requesting it.",
  );
}

initialize();
