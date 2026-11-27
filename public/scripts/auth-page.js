import { postJson, redirectIfProfileIncomplete } from "./shared/api.js";
import {
  hasPlusAlias,
  matchUniversityByEmail,
} from "./shared/edu-domain.js";
import {
  clearFieldError,
  setStatus,
  showFieldError,
  validateForm,
} from "./shared/form-validation.js";

const PENDING_SIGNUP_EMAIL_KEY = "chirpy:pendingSignupEmail";
const PENDING_SIGNUP_MESSAGE_KEY = "chirpy:pendingSignupMessage";
const PENDING_SIGNUP_UNIVERSITY_KEY = "chirpy:pendingSignupUniversity";

const loginForm = document.querySelector("#login-form");
const signupForm = document.querySelector("#signup-form");
const signupTab = document.querySelector("#signup-tab");
const panelTitle = document.querySelector("#account-panel-title");
const panelSub = document.querySelector("#account-panel-sub");

const signupEmailInput = document.querySelector("#signup-email");
const signupEmailHint = document.querySelector("#signup-email-hint");
const signupPasswordInput = document.querySelector("#signup-password");
const signupConfirmPasswordInput = document.querySelector(
  "#signup-confirm-password",
);

const loginResendBox = document.querySelector("#login-resend-box");
const loginResendButton = document.querySelector("#login-resend-button");
const loginResendStatus = document.querySelector("#login-resend-status");

const footerSignupLink = document.querySelector("#footer-signup-link");

let pendingVerificationEmail = "";
let universityDomainCatalog = [];
let universityCatalogLoaded = false;
let universityCatalogPromise = null;

async function ensureUniversityDomainCatalog() {
  if (universityCatalogLoaded) return universityDomainCatalog;
  if (universityCatalogPromise) return universityCatalogPromise;

  universityCatalogPromise = fetch("/api/auth/university-departments", {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  })
    .then((response) => (response.ok ? response.json() : null))
    .then((result) => {
      if (!result || !Array.isArray(result.universityDepartments)) {
        return [];
      }

      const uniqueUniversities = new Map();
      for (const item of result.universityDepartments) {
        if (!uniqueUniversities.has(item.universityId)) {
          uniqueUniversities.set(item.universityId, {
            universityId: item.universityId,
            universityName: item.universityName,
            universityShortName: item.universityShortName,
            eduMailDomains: Array.isArray(item.eduMailDomains)
              ? item.eduMailDomains
              : [],
          });
        }
      }

      universityDomainCatalog = [...uniqueUniversities.values()];
      universityCatalogLoaded = true;
      updateSignupDomainHint();
      return universityDomainCatalog;
    })
    .catch(() => [])
    .finally(() => {
      universityCatalogPromise = null;
    });

  return universityCatalogPromise;
}

function updateSignupDomainHint() {
  if (!signupEmailInput || !signupEmailHint) return;

  const rawValue = signupEmailInput.value.trim().toLowerCase();
  signupEmailInput.setCustomValidity("");

  if (!rawValue || !rawValue.includes("@")) {
    signupEmailHint.hidden = true;
    signupEmailHint.textContent = "";
    delete signupEmailHint.dataset.state;
    return;
  }

  const matched = matchUniversityByEmail(rawValue, universityDomainCatalog);
  if (matched) {
    if (hasPlusAlias(rawValue)) {
      const aliasMessage =
        "Institutional email addresses cannot include '+' aliases. Use your base university email address.";
      signupEmailInput.setCustomValidity(aliasMessage);
      signupEmailHint.hidden = true;
      signupEmailHint.textContent = "";
      delete signupEmailHint.dataset.state;
      showFieldError(signupEmailInput, aliasMessage);
      return;
    }

    clearFieldError(signupEmailInput);
    signupEmailHint.hidden = false;
    signupEmailHint.dataset.state = "match";
    signupEmailHint.textContent = `Matches ${matched.universityName} — your account and student affiliation will verify in 1 step.`;
    return;
  }

  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawValue) && universityCatalogLoaded) {
    signupEmailHint.hidden = false;
    signupEmailHint.dataset.state = "personal";
    signupEmailHint.textContent =
      "Personal email — you'll enter Chirpy right away and can verify your university email anytime later.";
    return;
  }

  signupEmailHint.hidden = true;
  signupEmailHint.textContent = "";
  delete signupEmailHint.dataset.state;
}

function redirectAuthenticatedUser(user) {
  if (redirectIfProfileIncomplete(user)) {
    return;
  }

  window.location.replace("./posts.html");
}

function syncPasswordMatch() {
  if (!signupConfirmPasswordInput.value) {
    signupConfirmPasswordInput.setCustomValidity("");
    return;
  }

  signupConfirmPasswordInput.setCustomValidity(
    signupConfirmPasswordInput.value !== signupPasswordInput.value
      ? "Passwords do not match."
      : "",
  );
}

function syncModeHeading() {
  const isSignup = signupTab?.getAttribute("aria-selected") === "true";
  if (panelTitle) {
    panelTitle.textContent = isSignup
      ? "Create your account"
      : "Sign in to your account";
  }
  if (panelSub) {
    panelSub.textContent = isSignup
      ? "Use your university email for 1-step verification, or a personal email."
      : "Use your username, personal email, or verified university email.";
  }
  if (isSignup) {
    void ensureUniversityDomainCatalog();
  }
}

const accountTabsList = document.querySelector(".account-tabs");
if (accountTabsList) {
  new MutationObserver(syncModeHeading).observe(accountTabsList, {
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-selected"],
  });
}
syncModeHeading();

function openSignupTab(event) {
  if (event) {
    event.preventDefault();
  }
  if (signupTab) {
    signupTab.click();
    syncModeHeading();
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.querySelector("#signup-email")?.focus({ preventScroll: true });
  }
}

footerSignupLink?.addEventListener("click", (event) => {
  openSignupTab(event);
});

for (const form of [loginForm, signupForm]) {
  form.addEventListener("input", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement)) {
      return;
    }

    if (field === signupEmailInput) {
      void ensureUniversityDomainCatalog();
      updateSignupDomainHint();
    }

    if (
      field === signupPasswordInput ||
      field === signupConfirmPasswordInput
    ) {
      syncPasswordMatch();
      if (signupConfirmPasswordInput.validity.valid) {
        clearFieldError(signupConfirmPasswordInput);
      }
    }

    if (field.validity.valid) {
      clearFieldError(field);
    }
  });
}

async function resendVerification(emailAddress, button, statusEl) {
  button.disabled = true;
  statusEl.textContent = "Sending verification email.";
  delete statusEl.dataset.state;

  try {
    const result = await postJson("/api/auth/resend-email-verification", {
      emailAddress,
    });
    statusEl.textContent = result.message;
    statusEl.dataset.state = "success";
  } catch (error) {
    statusEl.textContent = error.message;
    statusEl.dataset.state = "error";
  } finally {
    button.disabled = false;
  }
}

loginResendButton.addEventListener("click", () => {
  void resendVerification(
    pendingVerificationEmail,
    loginResendButton,
    loginResendStatus,
  );
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginResendBox.hidden = true;
  loginResendStatus.textContent = "";
  if (!validateForm(loginForm)) return;

  const button = loginForm.querySelector('[type="submit"]');
  button.disabled = true;
  setStatus(loginForm, "Signing in.");

  const identifier = loginForm.elements.identifier.value.trim();

  try {
    const result = await postJson("/api/auth/login", {
      identifier,
      password: loginForm.elements.password.value,
    });
    redirectAuthenticatedUser(result.user);
  } catch (error) {
    setStatus(loginForm, error.message, "error");
    if (
      /verification link|verify/i.test(error.message) &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)
    ) {
      pendingVerificationEmail = identifier;
      loginResendBox.hidden = false;
    }
    button.disabled = false;
  }
});

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  updateSignupDomainHint();
  syncPasswordMatch();
  if (!validateForm(signupForm)) return;

  const button = signupForm.querySelector('[type="submit"]');
  button.disabled = true;
  setStatus(signupForm, "Creating your account.");

  const emailAddress = signupForm.elements.emailAddress.value.trim();

  try {
    const result = await postJson("/api/auth/register", {
      emailAddress,
      password: signupForm.elements.password.value,
      confirmPassword: signupForm.elements.confirmPassword.value,
    });

    try {
      window.sessionStorage.setItem(PENDING_SIGNUP_EMAIL_KEY, emailAddress);
      window.sessionStorage.setItem(
        PENDING_SIGNUP_MESSAGE_KEY,
        result.message ||
          "Check your email for a verification link and follow the instructions to verify your account.",
      );
      if (result.matchedUniversity?.universityName) {
        window.sessionStorage.setItem(
          PENDING_SIGNUP_UNIVERSITY_KEY,
          result.matchedUniversity.universityName,
        );
      } else {
        window.sessionStorage.removeItem(PENDING_SIGNUP_UNIVERSITY_KEY);
      }
    } catch {
      // Proceed to check-email page even if sessionStorage is restricted.
    }

    window.location.assign("./check-email.html");
  } catch (error) {
    setStatus(signupForm, error.message, "error");
  } finally {
    button.disabled = false;
  }
});

function syncHashMode() {
  if (window.location.hash === "#signup") {
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}`,
    );
    openSignupTab();
  }
}

window.addEventListener("hashchange", syncHashMode);

async function loadSession() {
  try {
    const response = await fetch("/api/auth/me", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return;
    const result = await response.json();
    if (result?.user) {
      redirectAuthenticatedUser(result.user);
    }
  } catch {
    setStatus(loginForm, "Account status could not be checked.", "error");
  }
}

function showPasswordResetNoticeIfPresent() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("reset") !== "success") {
    return;
  }

  params.delete("reset");
  const nextQuery = params.toString();
  const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`;
  window.history.replaceState(null, "", nextUrl);

  setStatus(
    loginForm,
    "Your password has been reset. Sign in with your new password.",
    "success",
  );
  document.querySelector("#login-identifier")?.focus({ preventScroll: true });
}

showPasswordResetNoticeIfPresent();
syncHashMode();
loadSession();
