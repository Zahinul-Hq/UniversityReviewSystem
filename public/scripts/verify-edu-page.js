import { getJson, postJson, redirectIfProfileIncomplete } from "./shared/api.js";
import {
  emailMatchesDomains,
  formatAcceptedDomains,
  hasPlusAlias,
} from "./shared/edu-domain.js";
import {
  clearFieldError,
  setStatus,
  showFieldError,
  validateForm,
} from "./shared/form-validation.js";
import { syncNavSession } from "./shared/nav.js";

const PENDING_EDU_TOKEN_KEY = "chirpy:pendingEduVerificationToken";

const noticeEl = document.querySelector("#verify-edu-notice");
const step1El = document.querySelector("#edu-step-1");
const step2El = document.querySelector("#edu-step-2");
const step3El = document.querySelector("#edu-step-3");

const gatePanel = document.querySelector("#edu-gate");
const gateTitle = document.querySelector("#edu-gate-title");
const gateStatus = document.querySelector("#edu-gate-status");
const gateActions = document.querySelector("#edu-gate-actions");
const gatePrimary = document.querySelector("#edu-gate-primary");
const gateSecondary = document.querySelector("#edu-gate-secondary");

const alreadyVerifiedPanel = document.querySelector("#edu-already-verified");
const verifiedUniversityEl = document.querySelector("#edu-verified-university");
const verifiedDepartmentEl = document.querySelector("#edu-verified-department");
const verifiedEmailEl = document.querySelector("#edu-verified-email");

const unavailablePanel = document.querySelector("#edu-unavailable");
const unavailableCopyEl = document.querySelector("#edu-unavailable-copy");
const unavailableUniversityEl = document.querySelector("#edu-unavailable-university");
const unavailableDepartmentEl = document.querySelector("#edu-unavailable-department");

const requestWorkspace = document.querySelector("#edu-request-workspace");
const requestUniversityEl = document.querySelector("#edu-request-university");
const requestDepartmentEl = document.querySelector("#edu-request-department");
const acceptedDomainsEl = document.querySelector("#edu-accepted-domains");
const pendingNoticeEl = document.querySelector("#edu-pending-notice");
const requestForm = document.querySelector("#edu-request-form");
const eduEmailInput = document.querySelector("#edu-email-input");
const requestSubmitBtn = document.querySelector("#edu-request-submit");

const confirmWorkspace = document.querySelector("#edu-confirm-workspace");
const confirmUsernameEl = document.querySelector("#edu-confirm-username");
const confirmUniversityEl = document.querySelector("#edu-confirm-university");
const confirmEmailEl = document.querySelector("#edu-confirm-email");
const confirmButton = document.querySelector("#edu-confirm-button");
const confirmCancelLink = document.querySelector("#edu-confirm-cancel");
const confirmStatus = document.querySelector("#edu-confirm-status");

const confirmedPanel = document.querySelector("#edu-confirmed-panel");
const confirmedMessageEl = document.querySelector("#edu-confirmed-message");
const confirmedUsernameEl = document.querySelector("#edu-confirmed-username");
const confirmedUniversityEl = document.querySelector("#edu-confirmed-university");
const confirmedEmailEl = document.querySelector("#edu-confirmed-email");
const confirmedPrimary = document.querySelector("#edu-confirmed-primary");
const confirmedSecondary = document.querySelector("#edu-confirmed-secondary");

let activeToken = "";
let currentStatus = null;

function readStoredToken() {
  try {
    return window.sessionStorage.getItem(PENDING_EDU_TOKEN_KEY)?.trim() || "";
  } catch {
    return "";
  }
}

function saveStoredToken(token) {
  try {
    window.sessionStorage.setItem(PENDING_EDU_TOKEN_KEY, token);
  } catch {
    // Ignore storage errors in restricted browser modes.
  }
}

function clearStoredToken() {
  activeToken = "";
  try {
    window.sessionStorage.removeItem(PENDING_EDU_TOKEN_KEY);
  } catch {
    // Ignore storage errors in restricted browser modes.
  }
}

function setStepStates(step1, step2, step3) {
  const apply = (el, state) => {
    if (!el) return;
    el.classList.remove("is-current", "is-done");
    if (state === "current") el.classList.add("is-current");
    if (state === "done") el.classList.add("is-done");
  };
  apply(step1El, step1);
  apply(step2El, step2);
  apply(step3El, step3);
}

function hideAllPanels() {
  gatePanel.hidden = true;
  alreadyVerifiedPanel.hidden = true;
  unavailablePanel.hidden = true;
  requestWorkspace.hidden = true;
  confirmWorkspace.hidden = true;
  confirmedPanel.hidden = true;
}

function showGate({
  title,
  message,
  isError = false,
  primaryHref = "./index.html",
  primaryLabel = "Sign in",
  secondaryHref = "./posts.html",
  secondaryLabel = "Browse reviews",
  showActions = true,
}) {
  hideAllPanels();
  gatePanel.hidden = false;
  gateTitle.textContent = title;
  gateStatus.textContent = message;
  if (isError) {
    gateStatus.dataset.state = "error";
  } else {
    delete gateStatus.dataset.state;
  }

  gateActions.hidden = !showActions;
  if (showActions) {
    gatePrimary.href = primaryHref;
    gatePrimary.textContent = primaryLabel;
    gateSecondary.href = secondaryHref;
    gateSecondary.textContent = secondaryLabel;
  }
}

function validateEduEmailField() {
  if (!eduEmailInput || !currentStatus?.university) return;

  const rawValue = eduEmailInput.value.trim().toLowerCase();
  eduEmailInput.setCustomValidity("");

  if (!rawValue) {
    return;
  }

  if (hasPlusAlias(rawValue)) {
    const message =
      "Institutional email addresses cannot include '+' aliases. Use your base university email address.";
    eduEmailInput.setCustomValidity(message);
    showFieldError(eduEmailInput, message);
    return;
  }

  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawValue)) {
    const domains = currentStatus.university.eduMailDomains || [];
    if (!emailMatchesDomains(rawValue, domains)) {
      const formatted = formatAcceptedDomains(domains);
      const message = `Use a ${currentStatus.university.name} email ending in ${formatted} (subdomains are accepted).`;
      eduEmailInput.setCustomValidity(message);
      showFieldError(eduEmailInput, message);
      return;
    }
  }

  clearFieldError(eduEmailInput);
}

function renderRequestView(status) {
  currentStatus = status;
  hideAllPanels();

  if (status.isVerified) {
    setStepStates("done", "done", "done");
    noticeEl.textContent = "Student verification · Verified";
    verifiedUniversityEl.textContent = status.university?.name || "—";
    verifiedDepartmentEl.textContent = status.departmentName || "—";
    verifiedEmailEl.textContent =
      status.eduMailAddress || "Verified by administrator";
    alreadyVerifiedPanel.hidden = false;
    return;
  }

  const domains = status.university?.eduMailDomains || [];
  if (!status.university || domains.length === 0) {
    setStepStates("current", "", "");
    unavailableUniversityEl.textContent = status.university?.name || "—";
    unavailableDepartmentEl.textContent = status.departmentName || "—";
    unavailableCopyEl.textContent = status.university
      ? `Automatic email verification is not configured for ${status.university.name} yet.`
      : "Automatic email verification is not available for your current profile.";
    unavailablePanel.hidden = false;
    return;
  }

  requestUniversityEl.textContent = `${status.university.name} (${status.university.shortName})`;
  requestDepartmentEl.textContent = status.departmentName || "—";

  acceptedDomainsEl.replaceChildren();
  for (const domain of domains) {
    const chip = document.createElement("span");
    chip.className = "edu-domain-chip";
    chip.textContent = `@${domain}`;
    acceptedDomainsEl.append(chip);
  }

  if (domains[0]) {
    eduEmailInput.placeholder = `you@${domains[0]}`;
  }

  if (status.pendingVerification) {
    setStepStates("done", "current", "");
    pendingNoticeEl.textContent = `A verification link was sent to ${status.pendingVerification.eduMailAddress}. Open your inbox within 30 minutes, or send a new link below.`;
    pendingNoticeEl.hidden = false;
    if (!eduEmailInput.value) {
      eduEmailInput.value = status.pendingVerification.eduMailAddress;
    }
  } else {
    setStepStates("current", "", "");
    pendingNoticeEl.hidden = true;
    pendingNoticeEl.textContent = "";
  }

  requestWorkspace.hidden = false;
  eduEmailInput.focus();
}

async function loadRequestFlow() {
  showGate({
    title: "Checking verification status",
    message: "Please wait while we load your account details.",
    showActions: false,
  });

  const navState = await syncNavSession();
  if (navState.redirected) {
    return;
  }

  if (!navState.user) {
    setStepStates("current", "", "");
    showGate({
      title: "Sign in to verify your university email",
      message:
        "Log in to your Chirpy account first so we can send a verification link for your campus email.",
      primaryHref: "./index.html",
      primaryLabel: "Sign in",
      secondaryHref: "./posts.html",
      secondaryLabel: "Browse reviews",
      showActions: true,
    });
    return;
  }

  try {
    const status = await getJson(
      "/api/auth/edu-verification/status",
      "Verification status could not be loaded.",
    );
    renderRequestView(status);
  } catch (error) {
    showGate({
      title: "Could not load verification status",
      message: error.message || "Try reloading this page.",
      isError: true,
      primaryHref: "./verify-edu.html",
      primaryLabel: "Try again",
      secondaryHref: "./posts.html",
      secondaryLabel: "Browse reviews",
      showActions: true,
    });
  }
}

async function loadConfirmFlow(token) {
  setStepStates("done", "done", "current");
  noticeEl.textContent = "Step 3 of 3 · Confirm your institutional email";
  showGate({
    title: "Checking your verification link",
    message: "Please wait while we inspect your institutional verification link.",
    showActions: false,
  });

  void syncNavSession();

  try {
    const inspection = await postJson(
      "/api/auth/edu-verification/inspect",
      { token },
      "Institutional verification link is invalid or expired.",
    );
    activeToken = token;
    hideAllPanels();
    confirmUsernameEl.textContent = inspection.username
      ? `@${inspection.username}`
      : "Your Chirpy account";
    confirmUniversityEl.textContent = inspection.universityName || "—";
    confirmEmailEl.textContent = inspection.eduMailAddress || "—";
    confirmStatus.textContent = "";
    delete confirmStatus.dataset.state;
    confirmButton.disabled = false;
    confirmWorkspace.hidden = false;
    confirmButton.focus();
  } catch (error) {
    clearStoredToken();
    showGate({
      title: "Verification link expired or invalid",
      message:
        error.message ||
        "This institutional verification link is no longer active. Request a fresh link to verify your account.",
      isError: true,
      primaryHref: "./verify-edu.html",
      primaryLabel: "Request a new link",
      secondaryHref: "./posts.html",
      secondaryLabel: "Browse reviews",
      showActions: true,
    });
  }
}

eduEmailInput?.addEventListener("input", () => {
  validateEduEmailField();
});

requestForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  validateEduEmailField();
  if (!validateForm(requestForm)) return;

  requestSubmitBtn.disabled = true;
  setStatus(requestForm, "Sending verification link.");

  const eduMailAddress = eduEmailInput.value.trim();

  try {
    const result = await postJson(
      "/api/auth/edu-verification/request",
      { eduMailAddress },
      "The verification email could not be sent.",
    );

    setStepStates("done", "current", "");
    pendingNoticeEl.textContent = `Verification link sent to ${result.eduMailAddress}. Open your inbox within 30 minutes to confirm.`;
    pendingNoticeEl.hidden = false;
    setStatus(requestForm, result.message, "success");
  } catch (error) {
    setStatus(requestForm, error.message, "error");
  } finally {
    requestSubmitBtn.disabled = false;
  }
});

confirmButton?.addEventListener("click", async () => {
  if (!activeToken) {
    showGate({
      title: "Verification link missing",
      message: "Open a valid verification link from your university inbox.",
      isError: true,
      primaryHref: "./verify-edu.html",
      primaryLabel: "Request a new link",
      secondaryHref: "./posts.html",
      secondaryLabel: "Browse reviews",
      showActions: true,
    });
    return;
  }

  confirmButton.disabled = true;
  confirmStatus.textContent = "Verifying your institutional email.";
  delete confirmStatus.dataset.state;

  try {
    const result = await postJson(
      "/api/auth/edu-verification/confirm",
      { token: activeToken },
      "Your institutional email could not be verified.",
    );

    clearStoredToken();
    setStepStates("done", "done", "done");
    noticeEl.textContent = "Student verification · Complete";
    hideAllPanels();

    confirmedUsernameEl.textContent = result.user?.username
      ? `@${result.user.username}`
      : "Your Chirpy account";
    confirmedUniversityEl.textContent = result.user?.universityName || "—";
    confirmedEmailEl.textContent = result.user?.eduMailAddress || "—";

    if (result.isCurrentSessionUser) {
      confirmedMessageEl.textContent =
        result.message ||
        "Your institutional email is verified. You can now submit official campus ratings and cast 2× votes.";
      confirmedPrimary.href = "./rate-university.html";
      confirmedPrimary.textContent = "Rate your university";
      confirmedSecondary.href = "./posts.html";
      confirmedSecondary.textContent = "Browse reviews";
      await syncNavSession();
    } else {
      confirmedMessageEl.textContent =
        "Your institutional email is verified. Sign in here or return to your signed-in browser and refresh.";
      confirmedPrimary.href = "./index.html";
      confirmedPrimary.textContent = "Sign in to Chirpy";
      confirmedSecondary.href = "./posts.html";
      confirmedSecondary.textContent = "Browse reviews";
    }

    confirmedPanel.hidden = false;
  } catch (error) {
    if (/expired|invalid|already verified|already linked|no longer matches/i.test(error.message)) {
      clearStoredToken();
    }
    confirmStatus.textContent = error.message;
    confirmStatus.dataset.state = "error";
    confirmButton.disabled = false;
  }
});

confirmCancelLink?.addEventListener("click", () => {
  clearStoredToken();
});

async function initialize() {
  const params = new URLSearchParams(window.location.search);
  const urlToken = params.get("token")?.trim() || "";

  if (urlToken) {
    window.history.replaceState(null, "", window.location.pathname);
    saveStoredToken(urlToken);
    await loadConfirmFlow(urlToken);
    return;
  }

  const storedToken = readStoredToken();
  if (storedToken) {
    await loadConfirmFlow(storedToken);
    return;
  }

  await loadRequestFlow();
}

void initialize();
