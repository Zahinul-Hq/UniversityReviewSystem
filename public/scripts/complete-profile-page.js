import { postJson } from "./shared/api.js";
import {
  clearFieldError,
  setStatus,
  validateForm,
} from "./shared/form-validation.js";
import { createUniversityDepartmentSelector } from "./university-departments.js";

const PENDING_TOKEN_KEY = "chirpy:pendingVerificationToken";

const gatePanel = document.querySelector("#profile-gate");
const gateTitle = document.querySelector("#profile-gate-title");
const gateStatus = document.querySelector("#profile-gate-status");
const gateSigninLink = document.querySelector("#profile-gate-signin");
const workspace = document.querySelector("#complete-profile-workspace");
const form = document.querySelector("#complete-profile-form");
const usernameInput = document.querySelector("#profile-username");
const universitySelect = document.querySelector("#profile-university");
const departmentSelect = document.querySelector("#profile-department");
const universityNote = document.querySelector("#profile-university-note");
const departmentNote = document.querySelector("#profile-department-note");
const permanentWarning = document.querySelector("#profile-permanent-warning");
const submitButton = document.querySelector("#complete-profile-submit");
const cancelButton = document.querySelector("#complete-profile-cancel");

let activeVerificationToken = "";
let matchedUniversity = null;

const departmentSelector = createUniversityDepartmentSelector({
  universitySelect,
  departmentSelect,
  universityNote,
  departmentNote,
  signupButton: submitButton,
});

function readStoredToken() {
  try {
    return window.sessionStorage.getItem(PENDING_TOKEN_KEY)?.trim() || "";
  } catch {
    return "";
  }
}

function saveStoredToken(token) {
  try {
    window.sessionStorage.setItem(PENDING_TOKEN_KEY, token);
  } catch {
    // Ignore storage errors in restricted browser modes; in-memory token still works.
  }
}

function clearStoredToken() {
  activeVerificationToken = "";
  try {
    window.sessionStorage.removeItem(PENDING_TOKEN_KEY);
  } catch {
    // Ignore storage errors in restricted browser modes.
  }
}

function showGateError(title, message, allowSignInLink = true) {
  gatePanel.hidden = false;
  workspace.hidden = true;
  cancelButton.hidden = true;
  gateTitle.textContent = title;
  gateStatus.textContent = message;
  gateStatus.dataset.state = "error";
  gateSigninLink.hidden = !allowSignInLink;
}

function showProfileForm() {
  gatePanel.hidden = true;
  workspace.hidden = false;
  cancelButton.hidden = false;

  if (permanentWarning) {
    if (matchedUniversity) {
      permanentWarning.dataset.state = "matched";
      permanentWarning.replaceChildren();
      const strong = document.createElement("strong");
      strong.textContent = `Institutional email verified (${matchedUniversity.universityShortName}): `;
      permanentWarning.append(
        strong,
        `Your university is locked to ${matchedUniversity.universityName} and your student affiliation will verify automatically. Your department cannot be changed later.`,
      );
    } else {
      delete permanentWarning.dataset.state;
      permanentWarning.replaceChildren();
      const strong = document.createElement("strong");
      strong.textContent = "Permanent choice: ";
      permanentWarning.append(
        strong,
        "Your university and department cannot be changed after completing your profile. Choose carefully — you can verify your university email anytime later.",
      );
    }
  }

  void departmentSelector.load({
    lockedUniversityId: matchedUniversity?.universityId || "",
    lockedUniversityName: matchedUniversity?.universityName || "",
  });
  usernameInput.focus();
}

form.addEventListener("input", (event) => {
  const field = event.target;
  if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement)) {
    return;
  }
  if (field.validity.valid) {
    clearFieldError(field);
  }
});

form.addEventListener("change", (event) => {
  const field = event.target;
  if (field instanceof HTMLSelectElement && field.validity.valid) {
    clearFieldError(field);
  }
  submitButton.disabled = !universitySelect.value || !departmentSelect.value;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!validateForm(form)) return;

  if (!activeVerificationToken) {
    showGateError(
      "Verification link expired or missing",
      "Your verification link is no longer active. Sign up again or reopen a valid link from your email.",
      true,
    );
    return;
  }

  const association = departmentSelector.findAssociation(
    universitySelect.value,
    departmentSelect.value,
  );
  if (!association) {
    setStatus(
      form,
      "That department is not available at the selected university. Choose both again.",
      "error",
    );
    return;
  }

  submitButton.disabled = true;
  setStatus(form, "Verifying email and saving your profile.");

  try {
    await postJson(
      "/api/auth/complete-profile",
      {
        token: activeVerificationToken,
        username: usernameInput.value.trim(),
        universityDepartmentId: association.universityDepartmentId,
      },
      "Profile could not be completed.",
    );
    clearStoredToken();
    setStatus(form, "Email verified and profile completed. Opening reviews.", "success");
    window.location.replace("./posts.html");
  } catch (error) {
    if (/verification (link|token)/i.test(error.message)) {
      clearStoredToken();
      showGateError(
        "Verification link expired or invalid",
        error.message,
        true,
      );
      return;
    }

    setStatus(form, error.message, "error");
    submitButton.disabled = !universitySelect.value || !departmentSelect.value;
  }
});

cancelButton.addEventListener("click", () => {
  clearStoredToken();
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
    gateTitle.textContent = "Checking your verification link";
    gateStatus.textContent =
      "Please wait while we check your link and load your profile form.";

    try {
      const verification = await postJson(
        "/api/auth/verify-email",
        { token },
        "Verification link is invalid or expired.",
      );
      activeVerificationToken = token;
      matchedUniversity = verification?.matchedUniversity || null;
      showProfileForm();
      return;
    } catch (error) {
      clearStoredToken();
      showGateError(
        "Verification link expired or invalid",
        error.message,
        true,
      );
      return;
    }
  }

  try {
    const response = await fetch("/api/auth/me", {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
    });

    if (response.ok) {
      const result = await response.json().catch(() => ({}));
      if (result?.user?.isProfileComplete) {
        window.location.replace("./posts.html");
        return;
      }
    }
  } catch {
    // Fall through to missing verification link message.
  }

  showGateError(
    "Verification link required",
    "Open the verification link from your email within 30 minutes of signing up to complete your profile.",
    true,
  );
}

initialize();
