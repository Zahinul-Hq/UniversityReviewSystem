import { postJson } from "./shared/api.js";

const PENDING_RESET_EMAIL_KEY = "chirpy:pendingResetEmail";
const PENDING_RESET_MESSAGE_KEY = "chirpy:pendingResetMessage";

const emailAddressEl = document.querySelector("#check-reset-address");
const messageEl = document.querySelector("#check-reset-message");
const resendButton = document.querySelector("#resend-reset-button");
const resendStatus = document.querySelector("#resend-reset-status");
const backToLoginLink = document.querySelector("#back-to-login-link");
const navBackLink = document.querySelector("#check-reset-nav-back");

function readStorage(key) {
  try {
    return window.sessionStorage.getItem(key)?.trim() || "";
  } catch {
    return "";
  }
}

function clearPendingReset() {
  try {
    window.sessionStorage.removeItem(PENDING_RESET_EMAIL_KEY);
    window.sessionStorage.removeItem(PENDING_RESET_MESSAGE_KEY);
  } catch {
    // Ignore storage errors in restricted browser modes.
  }
}

const pendingEmail = readStorage(PENDING_RESET_EMAIL_KEY);
const pendingMessage = readStorage(PENDING_RESET_MESSAGE_KEY);

if (pendingEmail && emailAddressEl) {
  emailAddressEl.textContent = `Requested for ${pendingEmail}`;
  emailAddressEl.hidden = false;
  if (resendButton) {
    resendButton.hidden = false;
  }
}

if (pendingMessage && messageEl) {
  messageEl.textContent = pendingMessage;
}

resendButton?.addEventListener("click", async () => {
  if (!pendingEmail) return;

  resendButton.disabled = true;
  resendStatus.textContent = "Sending password reset email.";
  delete resendStatus.dataset.state;

  try {
    const result = await postJson(
      "/api/auth/forgot-password",
      { emailAddress: pendingEmail },
      "Password reset email could not be sent.",
    );
    resendStatus.textContent = result.message;
    resendStatus.dataset.state = "success";
  } catch (error) {
    resendStatus.textContent = error.message;
    resendStatus.dataset.state = "error";
  } finally {
    resendButton.disabled = false;
  }
});

for (const link of [backToLoginLink, navBackLink]) {
  link?.addEventListener("click", () => {
    clearPendingReset();
  });
}

async function redirectIfAlreadySignedIn() {
  try {
    const response = await fetch("/api/auth/me", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return;
    const result = await response.json().catch(() => ({}));
    if (result?.user?.isProfileComplete) {
      clearPendingReset();
      window.location.replace("./posts.html");
    }
  } catch {
    // Stay on check-reset-email page if session check fails.
  }
}

redirectIfAlreadySignedIn();
