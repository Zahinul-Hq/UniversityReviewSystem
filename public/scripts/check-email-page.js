import { postJson } from "./shared/api.js";

const PENDING_SIGNUP_EMAIL_KEY = "chirpy:pendingSignupEmail";
const PENDING_SIGNUP_MESSAGE_KEY = "chirpy:pendingSignupMessage";
const PENDING_SIGNUP_UNIVERSITY_KEY = "chirpy:pendingSignupUniversity";

const emailAddressEl = document.querySelector("#check-email-address");
const messageEl = document.querySelector("#check-email-message");
const universityNoteEl = document.querySelector("#check-email-university-note");
const resendButton = document.querySelector("#resend-verification-button");
const resendStatus = document.querySelector("#resend-verification-status");
const backToLoginLink = document.querySelector("#back-to-login-link");
const navBackLink = document.querySelector("#check-email-nav-back");

function readStorage(key) {
  try {
    return window.sessionStorage.getItem(key)?.trim() || "";
  } catch {
    return "";
  }
}

function clearPendingSignup() {
  try {
    window.sessionStorage.removeItem(PENDING_SIGNUP_EMAIL_KEY);
    window.sessionStorage.removeItem(PENDING_SIGNUP_MESSAGE_KEY);
    window.sessionStorage.removeItem(PENDING_SIGNUP_UNIVERSITY_KEY);
  } catch {
    // Ignore storage errors in restricted browser modes.
  }
}

const pendingEmail = readStorage(PENDING_SIGNUP_EMAIL_KEY);
const pendingMessage = readStorage(PENDING_SIGNUP_MESSAGE_KEY);
const pendingUniversity = readStorage(PENDING_SIGNUP_UNIVERSITY_KEY);

if (pendingEmail && emailAddressEl) {
  emailAddressEl.textContent = `Sent to ${pendingEmail}`;
  emailAddressEl.hidden = false;
  if (resendButton) {
    resendButton.hidden = false;
  }
}

if (pendingMessage && messageEl) {
  messageEl.textContent = pendingMessage;
}

if (pendingUniversity && universityNoteEl) {
  universityNoteEl.textContent = `Institutional signup detected — opening this link will verify your account and ${pendingUniversity} student affiliation in one step.`;
  universityNoteEl.hidden = false;
}

resendButton?.addEventListener("click", async () => {
  if (!pendingEmail) return;

  resendButton.disabled = true;
  resendStatus.textContent = "Sending verification email.";
  delete resendStatus.dataset.state;

  try {
    const result = await postJson("/api/auth/resend-email-verification", {
      emailAddress: pendingEmail,
    });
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
    clearPendingSignup();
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
      clearPendingSignup();
      window.location.replace("./posts.html");
    }
  } catch {
    // Stay on check-email page if session check fails.
  }
}

redirectIfAlreadySignedIn();
