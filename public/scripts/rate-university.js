import {
  getJson,
  postJson,
  redirectIfProfileIncomplete,
} from "./shared/api.js";
import { applyNavSession } from "./shared/nav.js";

const STOP_META = {
  1: {
    short: "Gap",
    title: "Major gap",
    fallback:
      "Severely lacking in day-to-day student life and creates regular frustration.",
  },
  2: {
    short: "Weak",
    title: "Below standard",
    fallback:
      "Inconsistent or noticeably weak; needs substantial improvement for students.",
  },
  3: {
    short: "Fair",
    title: "Mixed",
    fallback:
      "Covers basic expectations overall, with both bright spots and room to improve.",
  },
  4: {
    short: "Strong",
    title: "Strong",
    fallback:
      "Dependable, well-run, and a clear positive part of the campus experience.",
  },
  5: {
    short: "Standout",
    title: "Standout strength",
    fallback:
      "Exceptional quality that genuinely elevates daily life and outcomes for students.",
  },
};

const dom = {
  notice: document.querySelector("#rating-notice"),
  campusLabel: document.querySelector("#rating-campus-label"),
  universityName: document.querySelector("#rating-university-name"),
  departmentName: document.querySelector("#rating-department-name"),

  gate: document.querySelector("#rating-gate"),
  gateMessage: document.querySelector("#rating-gate-message"),
  retryButton: document.querySelector("#rating-retry"),

  previewBanner: document.querySelector("#rating-preview-banner"),
  previewText: document.querySelector("#preview-banner-text"),
  previewLink: document.querySelector("#preview-banner-link"),

  split: document.querySelector("#rating-split"),
  rail: document.querySelector("#rating-rail"),
  mobileRailToggle: document.querySelector("#mobile-rail-toggle"),
  mobileStepNum: document.querySelector("#mobile-step-num"),
  mobileStepTitle: document.querySelector("#mobile-step-title"),
  mobileStepMeta: document.querySelector("#mobile-step-meta"),
  mobileToggleAction: document.querySelector("#mobile-toggle-action"),
  railRatedCount: document.querySelector("#rail-rated-count"),
  stepList: document.querySelector("#rating-step-list"),

  categoryCard: document.querySelector("#rating-category-card"),
  stageStepEyebrow: document.querySelector("#stage-step-eyebrow"),
  stageRatedPill: document.querySelector("#stage-rated-pill"),
  stageTagName: document.querySelector("#stage-tag-name"),
  stageTagShort: document.querySelector("#stage-tag-short"),
  stageScopeChips: document.querySelector("#stage-scope-chips"),
  stageScopeNote: document.querySelector("#stage-scope-note"),
  impactTrack: document.querySelector("#impact-track"),
  impactTrackFill: document.querySelector("#impact-track-fill"),
  impactTrackStops: document.querySelector("#impact-track-stops"),
  impactVerdict: document.querySelector("#impact-verdict"),
  impactVerdictTitle: document.querySelector("#impact-verdict-title"),
  impactVerdictDesc: document.querySelector("#impact-verdict-desc"),
  stageError: document.querySelector("#stage-error"),
  stagePrevBtn: document.querySelector("#stage-prev-btn"),
  stageNextBtn: document.querySelector("#stage-next-btn"),
  stageNextLabel: document.querySelector("#stage-next-label"),

  summaryCard: document.querySelector("#rating-summary-card"),
  summaryOverallScore: document.querySelector("#summary-overall-score"),
  summaryOverallNote: document.querySelector("#summary-overall-note"),
  summaryTitle: document.querySelector("#summary-title"),
  summaryReviewList: document.querySelector("#summary-review-list"),
  summaryPreviewLock: document.querySelector("#summary-preview-lock"),
  summaryPreviewLockText: document.querySelector("#summary-preview-lock-text"),
  summaryPreviewPrevBtn: document.querySelector("#summary-preview-prev-btn"),
  summaryPreviewCta: document.querySelector("#summary-preview-cta"),
  summaryPreviewCtaLabel: document.querySelector("#summary-preview-cta-label"),
  submitForm: document.querySelector("#rating-submit-form"),
  summaryBackBtn: document.querySelector("#summary-back-btn"),
  submitBtn: document.querySelector("#rating-submit"),
  submitLabel: document.querySelector("#rating-submit-label"),
  formStatus: document.querySelector("#rating-form-status"),

  receipt: document.querySelector("#rating-complete"),
  receiptDate: document.querySelector("#rating-complete-date"),
  receiptTitle: document.querySelector("#rating-complete-title"),
  receiptMessage: document.querySelector("#rating-complete-message"),
  receiptOverall: document.querySelector("#rating-receipt-overall"),
  receiptList: document.querySelector("#rating-receipt-list"),
  receiptRatingsLink: document.querySelector("#receipt-ratings-link"),
};

const state = {
  tags: [],
  selections: new Map(),
  currentStep: 0,
  mode: "guest", // "guest" | "unverified" | "eligible"
  user: null,
  affiliation: null,
  isDraggingTrack: false,
  isSubmitting: false,
};

function padStep(num) {
  return String(num).padStart(2, "0");
}

function getStopDescription(tag, score) {
  const key = String(score);
  const rubricText =
    tag?.ratingRubric && typeof tag.ratingRubric[key] === "string"
      ? tag.ratingRubric[key].trim()
      : "";
  return rubricText || STOP_META[score].fallback;
}

/**
 * Parses `longDescription` into scannable topic chips + optional 1-line boundary note.
 * Supports `Chip 1 | Chip 2 || Boundary note` as well as newline/semicolon/comma fallbacks
 * for any future admin-created tag.
 */
function parseScopeGuidance(tag) {
  const raw =
    typeof tag?.longDescription === "string" && tag.longDescription.trim()
      ? tag.longDescription.trim()
      : tag?.description || "";

  const [mainPart, boundaryPart = ""] = raw.split("||");
  const trimmedMain = mainPart.trim();
  const note = boundaryPart.trim();

  let chips = [];
  if (trimmedMain.includes("|")) {
    chips = trimmedMain.split("|");
  } else if (trimmedMain.includes("\n")) {
    chips = trimmedMain.split("\n");
  } else if (trimmedMain.includes(";")) {
    chips = trimmedMain.split(";");
  } else if (trimmedMain.length <= 160 && trimmedMain.includes(",")) {
    chips = trimmedMain.split(/,\s*(?:and\s+)?/i);
  } else if (trimmedMain) {
    chips = trimmedMain
      .split(/\.\s+/)
      .map((sentence) => sentence.replace(/\.$/, ""));
  }

  const normalizedChips = chips
    .map((item) => item.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);

  return {
    chips: normalizedChips.length > 0 ? normalizedChips : [tag.description],
    note,
  };
}

function computeAverageFromValues(values) {
  if (!values.length) return null;
  const total = values.reduce((sum, v) => sum + v, 0);
  return (total / values.length).toFixed(1);
}

function formatSubmittedDate(value) {
  if (!value) return "Submitted review";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Submitted review";
  return `Submitted ${parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

async function loadCurrentUser() {
  const response = await fetch("/api/auth/me", {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });

  if (response.status === 401) {
    return null;
  }

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || "Your account could not be checked.");
  }

  if (redirectIfProfileIncomplete(result.user)) {
    return { redirected: true };
  }

  return result.user;
}

function showGate(message, isError = false) {
  dom.gate.hidden = false;
  dom.previewBanner.hidden = true;
  dom.split.hidden = true;
  dom.receipt.hidden = true;
  dom.gateMessage.textContent = message;
  if (isError) {
    dom.gate.dataset.state = "error";
  } else {
    delete dom.gate.dataset.state;
  }
}

function closeMobileRail() {
  dom.rail.classList.remove("is-open");
  dom.mobileRailToggle.setAttribute("aria-expanded", "false");
  dom.mobileToggleAction.textContent = "All steps";
}

function draftStorageKey(userId) {
  return userId ? `chirpy:ratingDraft:${userId}` : "";
}

function saveDraftSelections() {
  const key = draftStorageKey(state.user?.userId);
  if (!key) return;
  try {
    window.sessionStorage.setItem(
      key,
      JSON.stringify([...state.selections.entries()]),
    );
  } catch {
    // Ignore storage errors in restricted browser modes.
  }
}

function restoreDraftSelections() {
  const key = draftStorageKey(state.user?.userId);
  if (!key) return;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return;
    const entries = JSON.parse(raw);
    if (!Array.isArray(entries)) return;
    const validTagIds = new Set(state.tags.map((tag) => tag.tagId));
    for (const entry of entries) {
      if (
        Array.isArray(entry) &&
        typeof entry[0] === "string" &&
        validTagIds.has(entry[0]) &&
        Number.isInteger(entry[1]) &&
        entry[1] >= 1 &&
        entry[1] <= 5
      ) {
        state.selections.set(entry[0], entry[1]);
      }
    }
  } catch {
    // Ignore malformed or restricted storage entries.
  }
}

function clearDraftSelections() {
  const key = draftStorageKey(state.user?.userId);
  if (!key) return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage errors in restricted browser modes.
  }
}

function renderPreviewBanner() {
  if (state.mode === "eligible") {
    dom.previewBanner.hidden = true;
    return;
  }

  dom.previewBanner.hidden = false;

  if (state.mode === "guest") {
    dom.previewText.textContent =
      "Preview mode — explore each category and test the 1 to 5 scale below. Sign in with a verified student account to submit.";
    dom.previewLink.href = "./index.html";
    dom.previewLink.textContent = "Sign in to rate";
    return;
  }

  dom.previewText.textContent =
    "Verify your university email to submit official 1 to 5 campus ratings — your selections below stay saved while you verify.";
  dom.previewLink.href = "./verify-edu.html";
  dom.previewLink.textContent = "Verify university email";
}

function renderStepRail() {
  const total = state.tags.length;
  const ratedCount = state.selections.size;
  const isSummaryStep = state.currentStep === total;

  dom.railRatedCount.textContent = `${ratedCount} of ${total} rated`;

  if (isSummaryStep) {
    dom.mobileStepNum.textContent = padStep(total + 1);
    dom.mobileStepTitle.textContent = "Confirm and submit";
  } else {
    const activeTag = state.tags[state.currentStep];
    dom.mobileStepNum.textContent = padStep(state.currentStep + 1);
    dom.mobileStepTitle.textContent = activeTag ? activeTag.name : "Category";
  }
  dom.mobileStepMeta.textContent = `${ratedCount} of ${total} categories rated`;

  dom.stepList.replaceChildren();

  state.tags.forEach((tag, index) => {
    const score = state.selections.get(tag.tagId);
    const isCurrent = state.currentStep === index;
    const isDone = Number.isInteger(score);

    const li = document.createElement("li");
    li.className = "onboarding-steps__item";
    if (isCurrent) li.classList.add("is-current");
    if (isDone) li.classList.add("is-done");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "review-steps__btn";
    btn.dataset.stepIndex = String(index);
    if (isCurrent) {
      btn.setAttribute("aria-current", "step");
    }

    const num = document.createElement("span");
    num.className = "onboarding-steps__num mono";
    num.textContent = padStep(index + 1);

    const copy = document.createElement("span");
    copy.className = "onboarding-steps__copy";

    const title = document.createElement("span");
    title.className = "onboarding-steps__title";
    title.textContent = tag.name;

    const meta = document.createElement("span");
    meta.className = "onboarding-steps__meta";
    meta.textContent = isDone
      ? `${score} of 5 · ${STOP_META[score].title}`
      : tag.description;

    copy.append(title, meta);
    btn.append(num, copy);
    li.append(btn);
    dom.stepList.append(li);
  });

  const summaryLi = document.createElement("li");
  summaryLi.className = "onboarding-steps__item";
  if (isSummaryStep) summaryLi.classList.add("is-current");
  if (ratedCount === total && total > 0) summaryLi.classList.add("is-done");

  const summaryBtn = document.createElement("button");
  summaryBtn.type = "button";
  summaryBtn.className = "review-steps__btn";
  summaryBtn.dataset.stepIndex = String(total);
  if (isSummaryStep) {
    summaryBtn.setAttribute("aria-current", "step");
  }

  const summaryNum = document.createElement("span");
  summaryNum.className = "onboarding-steps__num mono";
  summaryNum.textContent = padStep(total + 1);

  const summaryCopy = document.createElement("span");
  summaryCopy.className = "onboarding-steps__copy";

  const summaryTitle = document.createElement("span");
  summaryTitle.className = "onboarding-steps__title";
  summaryTitle.textContent = "Confirm and submit";

  const summaryMeta = document.createElement("span");
  summaryMeta.className = "onboarding-steps__meta";
  summaryMeta.textContent =
    ratedCount === total
      ? `All ${total} categories rated`
      : `${ratedCount} of ${total} rated · All required`;

  summaryCopy.append(summaryTitle, summaryMeta);
  summaryBtn.append(summaryNum, summaryCopy);
  summaryLi.append(summaryBtn);
  dom.stepList.append(summaryLi);
}

function updateVerdictAndTrackUI(tag, selectedScore) {
  const stopLabels = dom.impactTrackStops.querySelectorAll(".impact-stop");
  stopLabels.forEach((stopEl) => {
    const score = Number(stopEl.dataset.score);
    const input = stopEl.querySelector("input");
    const isSelected = selectedScore === score;
    const isPassed =
      Number.isInteger(selectedScore) && score < selectedScore;

    stopEl.classList.toggle("is-selected", isSelected);
    stopEl.classList.toggle("is-passed", isPassed);
    if (input) {
      input.checked = isSelected;
    }
  });

  if (!Number.isInteger(selectedScore)) {
    dom.impactTrackFill.style.setProperty("--track-progress", "0");
    delete dom.impactVerdict.dataset.selected;
    dom.impactVerdictTitle.textContent = "What your score represents";
    dom.impactVerdictDesc.textContent =
      "Tap or slide across the 5 stops above to compare what each rating means before moving to the next category.";
    dom.stageRatedPill.textContent = "Select 1 to 5";
    delete dom.stageRatedPill.dataset.rated;
    return;
  }

  const meta = STOP_META[selectedScore];
  const progress = (selectedScore - 1) / 4;
  dom.impactTrackFill.style.setProperty("--track-progress", String(progress));

  dom.impactVerdict.dataset.selected = "true";
  dom.impactVerdictTitle.textContent = `${selectedScore} of 5 · ${meta.title}`;
  dom.impactVerdictDesc.textContent = getStopDescription(tag, selectedScore);

  dom.stageRatedPill.textContent = `${selectedScore} of 5 · ${meta.title}`;
  dom.stageRatedPill.dataset.rated = "true";
}

function buildTrackStopsForTag(tag, selectedScore) {
  dom.impactTrackStops.replaceChildren();

  for (let score = 1; score <= 5; score += 1) {
    const meta = STOP_META[score];
    const label = document.createElement("label");
    label.className = "impact-stop";
    label.dataset.score = String(score);

    const input = document.createElement("input");
    input.type = "radio";
    input.name = `rating-stop-${tag.tagId}`;
    input.value = String(score);
    input.checked = selectedScore === score;
    input.setAttribute(
      "aria-label",
      `${score} out of 5, ${meta.title}: ${getStopDescription(tag, score)}`,
    );

    const node = document.createElement("span");
    node.className = "impact-stop__node";
    node.setAttribute("aria-hidden", "true");
    node.textContent = String(score);

    const caption = document.createElement("span");
    caption.className = "impact-stop__caption";
    caption.setAttribute("aria-hidden", "true");
    caption.textContent = meta.short;

    label.append(input, node, caption);
    dom.impactTrackStops.append(label);
  }

  updateVerdictAndTrackUI(tag, selectedScore);
}

function renderScopeSection(tag) {
  const { chips, note } = parseScopeGuidance(tag);
  dom.stageScopeChips.replaceChildren();

  for (const item of chips) {
    const li = document.createElement("li");
    li.className = "rating-scope__chip";
    li.textContent = item;
    dom.stageScopeChips.append(li);
  }

  if (note) {
    dom.stageScopeNote.hidden = false;
    dom.stageScopeNote.textContent = `Note: ${note}`;
  } else {
    dom.stageScopeNote.hidden = true;
    dom.stageScopeNote.textContent = "";
  }
}

function renderActiveCategoryCard() {
  const total = state.tags.length;
  const tag = state.tags[state.currentStep];
  if (!tag) return;

  dom.categoryCard.hidden = false;
  dom.summaryCard.hidden = true;
  dom.stageError.hidden = true;

  dom.stageStepEyebrow.textContent = `Category ${state.currentStep + 1} of ${total}`;
  dom.stageTagName.textContent = tag.name;
  dom.stageTagShort.textContent = tag.description;
  renderScopeSection(tag);

  const selectedScore = state.selections.get(tag.tagId);
  buildTrackStopsForTag(tag, selectedScore);

  dom.stagePrevBtn.disabled = state.currentStep === 0;
  dom.stageNextLabel.textContent =
    state.currentStep === total - 1 ? "Review ratings" : "Next category";
}

function renderSummaryStep() {
  const total = state.tags.length;
  const ratedValues = [];

  dom.categoryCard.hidden = true;
  dom.summaryCard.hidden = false;
  dom.formStatus.textContent = "";
  delete dom.formStatus.dataset.state;

  dom.summaryReviewList.replaceChildren();

  state.tags.forEach((tag, index) => {
    const score = state.selections.get(tag.tagId);
    const hasScore = Number.isInteger(score);
    if (hasScore) {
      ratedValues.push(score);
    }

    const li = document.createElement("li");
    if (!hasScore) {
      li.classList.add("is-missing");
    }

    const name = document.createElement("span");
    name.className = "rows__name";
    name.textContent = tag.name;

    const meta = document.createElement("p");
    meta.className = "rating-summary-rows__meta";
    meta.textContent = hasScore
      ? getStopDescription(tag, score)
      : "Rating required before submitting.";

    const right = document.createElement("div");
    right.className = "rating-summary-rows__right";

    const scoreSpan = document.createElement("span");
    scoreSpan.textContent = hasScore
      ? `${score} of 5 · ${STOP_META[score].title}`
      : "Unrated";

    const jumpBtn = document.createElement("button");
    jumpBtn.type = "button";
    jumpBtn.className = "rating-jump-btn";
    jumpBtn.dataset.jumpStep = String(index);
    jumpBtn.textContent = hasScore ? "Change" : "Rate";

    right.append(scoreSpan, jumpBtn);
    li.append(name, meta, right);
    dom.summaryReviewList.append(li);
  });

  const ratedCount = ratedValues.length;
  const allRated = ratedCount === total && total > 0;
  const average = computeAverageFromValues(ratedValues);

  dom.summaryOverallScore.textContent = average ? `${average} / 5.0` : "—";
  dom.summaryOverallNote.textContent = `${ratedCount} of ${total} rated`;

  if (state.mode === "eligible") {
    dom.summaryPreviewLock.hidden = true;
    dom.submitForm.hidden = false;
    dom.submitLabel.textContent = `Submit ${total} ratings`;
    dom.submitBtn.disabled = !allRated || state.isSubmitting;
  } else {
    dom.submitForm.hidden = true;
    dom.summaryPreviewLock.hidden = false;

    if (state.mode === "guest") {
      dom.summaryPreviewLockText.textContent =
        "Sign in with a verified student account to submit your permanent campus ratings.";
      dom.summaryPreviewCta.href = "./index.html";
      dom.summaryPreviewCtaLabel.textContent = "Sign in to rate";
    } else {
      dom.summaryPreviewLockText.textContent =
        "Verify your university email to submit official campus scores — your ratings stay saved on this browser while you verify.";
      dom.summaryPreviewCta.href = "./verify-edu.html";
      dom.summaryPreviewCtaLabel.textContent = "Verify university email";
    }
  }
}

function renderWorkspace(focusHeading = false) {
  renderStepRail();

  if (state.currentStep >= state.tags.length) {
    renderSummaryStep();
    if (focusHeading) {
      dom.summaryTitle.focus();
    }
  } else {
    renderActiveCategoryCard();
    if (focusHeading) {
      dom.stageTagName.focus();
    }
  }
}

function goToStep(stepIndex, focusHeading = false) {
  const maxStep = state.tags.length;
  state.currentStep = Math.max(0, Math.min(maxStep, stepIndex));
  closeMobileRail();
  renderWorkspace(focusHeading);
}

function selectScoreForCurrentTag(score) {
  const tag = state.tags[state.currentStep];
  if (!tag || score < 1 || score > 5) return;

  if (state.selections.get(tag.tagId) === score) return;

  state.selections.set(tag.tagId, score);
  saveDraftSelections();
  dom.stageError.hidden = true;
  updateVerdictAndTrackUI(tag, score);
  renderStepRail();
}

function handleNextStep() {
  const tag = state.tags[state.currentStep];
  if (!tag) return;

  if (state.mode === "eligible" && !state.selections.has(tag.tagId)) {
    dom.stageError.hidden = false;
    dom.stageError.textContent = `Choose a rating from 1 to 5 for ${tag.name}.`;
    const firstInput = dom.impactTrackStops.querySelector("input");
    if (firstInput) firstInput.focus();
    return;
  }

  goToStep(state.currentStep + 1, true);
}

function renderReceipt({ title, message, review }) {
  dom.gate.hidden = true;
  dom.previewBanner.hidden = true;
  dom.split.hidden = true;
  dom.receipt.hidden = false;

  dom.receiptTitle.textContent = title;
  dom.receiptMessage.textContent = message;
  dom.receiptDate.textContent = formatSubmittedDate(review?.submittedAt);

  if (state.affiliation?.universityId) {
    dom.receiptRatingsLink.href = `./university-reviews.html?universityId=${encodeURIComponent(
      state.affiliation.universityId,
    )}`;
  } else {
    dom.receiptRatingsLink.href = "./university-reviews.html";
  }

  const submittedRatings = Array.isArray(review?.ratings) ? review.ratings : [];
  const ratingByTagId = new Map(
    submittedRatings.map((item) => [item.tagId, item]),
  );

  const orderedItems = [];
  const seenTagIds = new Set();

  for (const activeTag of state.tags) {
    const matched = ratingByTagId.get(activeTag.tagId);
    orderedItems.push({
      name: activeTag.name,
      description: activeTag.description,
      rating: matched ? matched.rating : null,
    });
    seenTagIds.add(activeTag.tagId);
  }

  for (const submitted of submittedRatings) {
    if (!seenTagIds.has(submitted.tagId)) {
      orderedItems.push({
        name: submitted.name,
        description: submitted.description,
        rating: submitted.rating,
      });
    }
  }

  const numericRatings = orderedItems
    .map((item) => item.rating)
    .filter((val) => Number.isInteger(val));
  const avg = computeAverageFromValues(numericRatings);
  dom.receiptOverall.textContent = avg ? `${avg} / 5.0` : "—";

  dom.receiptList.replaceChildren();

  for (const item of orderedItems) {
    const row = document.createElement("article");
    row.className = "average-item";

    const head = document.createElement("div");
    head.className = "average-item__head";

    const name = document.createElement("h3");
    name.className = "average-item__name";
    name.textContent = item.name;

    const score = document.createElement("span");
    score.className = "average-item__score";
    const hasRating = Number.isInteger(item.rating);
    score.textContent = hasRating
      ? `${item.rating} of 5 · ${STOP_META[item.rating].title}`
      : "Added after your review";

    head.append(name, score);

    const desc = document.createElement("p");
    desc.className = "receipt-item__desc";
    desc.textContent = item.description;

    const bar = document.createElement("div");
    bar.className = "average-item__bar";
    bar.setAttribute("aria-hidden", "true");

    const fill = document.createElement("div");
    fill.className = "average-item__fill";
    fill.style.width = hasRating ? `${(item.rating / 5) * 100}%` : "0%";
    bar.append(fill);

    row.append(head, desc, bar);
    dom.receiptList.append(row);
  }
}

async function refreshActiveTagsAfterMismatch() {
  const tagResult = await getJson("/api/reviews/tags");
  if (!Array.isArray(tagResult.tags) || tagResult.tags.length === 0) {
    throw new Error("There are no active review categories right now.");
  }

  const activeIds = new Set(tagResult.tags.map((t) => t.tagId));
  for (const existingTagId of [...state.selections.keys()]) {
    if (!activeIds.has(existingTagId)) {
      state.selections.delete(existingTagId);
    }
  }

  state.tags = tagResult.tags;
  dom.notice.textContent = `About 2 min · ${state.tags.length} categories · 1 permanent submission`;
  const firstUnratedIndex = state.tags.findIndex(
    (t) => !state.selections.has(t.tagId),
  );
  goToStep(
    firstUnratedIndex === -1 ? state.tags.length : firstUnratedIndex,
    true,
  );
}

async function handleAtomicSubmit(event) {
  event.preventDefault();
  if (state.mode !== "eligible" || state.isSubmitting) return;

  const missingIndex = state.tags.findIndex(
    (tag) => !Number.isInteger(state.selections.get(tag.tagId)),
  );
  if (missingIndex !== -1) {
    dom.formStatus.textContent =
      "Every active category must be rated before submitting.";
    dom.formStatus.dataset.state = "error";
    goToStep(missingIndex, true);
    return;
  }

  const ratings = state.tags.map((tag) => ({
    tagId: tag.tagId,
    rating: state.selections.get(tag.tagId),
  }));

  state.isSubmitting = true;
  dom.submitBtn.disabled = true;
  dom.formStatus.textContent = "Sending your ratings…";
  delete dom.formStatus.dataset.state;

  try {
    await postJson("/api/reviews", { ratings });
    clearDraftSelections();
    const submittedReview = {
      submittedAt: new Date().toISOString(),
      ratings: state.tags.map((tag) => ({
        tagId: tag.tagId,
        name: tag.name,
        description: tag.description,
        rating: state.selections.get(tag.tagId),
        isActive: true,
      })),
    };

    renderReceipt({
      title: "Ratings saved",
      message: state.affiliation?.universityName
        ? `Your ratings across all ${ratings.length} categories have been added to ${state.affiliation.universityName}.`
        : `Your ratings across all ${ratings.length} categories have been recorded.`,
      review: submittedReview,
    });
    dom.receiptTitle.focus();
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Your ratings could not be submitted.";

    if (message.includes("every active review tag")) {
      try {
        await refreshActiveTagsAfterMismatch();
        dom.stageError.hidden = false;
        dom.stageError.textContent =
          "Active categories were updated. Rate any newly added category and submit again.";
        return;
      } catch {
        // Fall through to form status error
      }
    }

    dom.formStatus.textContent = message;
    dom.formStatus.dataset.state = "error";
  } finally {
    state.isSubmitting = false;
    dom.submitBtn.disabled = state.selections.size !== state.tags.length;
  }
}

async function loadReviewPage() {
  dom.retryButton.hidden = true;
  showGate("Loading review categories…");

  try {
    const [tagResult, userResult] = await Promise.all([
      getJson("/api/reviews/tags"),
      loadCurrentUser(),
    ]);

    if (userResult && userResult.redirected) {
      return;
    }

    state.user = userResult;
    applyNavSession(state.user);

    if (!Array.isArray(tagResult.tags) || tagResult.tags.length === 0) {
      showGate("There are no active review categories right now.", true);
      return;
    }

    state.tags = tagResult.tags;
    state.selections.clear();
    state.currentStep = 0;
    dom.notice.textContent = `About 2 min · ${state.tags.length} ${state.tags.length === 1 ? "category" : "categories"} · 1 permanent submission`;

    if (!state.user) {
      state.mode = "guest";
      state.affiliation = null;
      dom.campusLabel.textContent = "Preview mode";
      dom.universityName.textContent = "Not signed in";
      dom.departmentName.textContent = "";

      dom.gate.hidden = true;
      dom.receipt.hidden = true;
      renderPreviewBanner();
      dom.split.hidden = false;
      renderWorkspace(false);
      return;
    }

    const [reviewStatus, departmentResult] = await Promise.all([
      getJson("/api/reviews/me"),
      getJson("/api/auth/university-departments"),
    ]);

    const affiliation = Array.isArray(departmentResult.universityDepartments)
      ? departmentResult.universityDepartments.find(
          (item) =>
            item.universityDepartmentId === state.user.universityDepartmentId,
        )
      : null;

    if (!affiliation) {
      throw new Error("Your university affiliation could not be found.");
    }

    state.affiliation = affiliation;
    dom.campusLabel.textContent = state.user.isVerified
      ? "Verified student"
      : "Affiliation pending";
    dom.universityName.textContent = affiliation.universityName;
    dom.departmentName.textContent = affiliation.departmentName;

    if (reviewStatus.hasReviewed) {
      renderReceipt({
        title: "Ratings already submitted",
        message: `Your permanent evaluation for ${affiliation.universityName} is included in the campus category averages.`,
        review: reviewStatus.review,
      });
      return;
    }

    state.mode = state.user.isVerified ? "eligible" : "unverified";
    restoreDraftSelections();
    dom.gate.hidden = true;
    dom.receipt.hidden = true;
    renderPreviewBanner();
    dom.split.hidden = false;
    renderWorkspace(false);
  } catch (error) {
    showGate(
      error instanceof Error
        ? error.message
        : "Your review workspace could not be loaded.",
      true,
    );
    dom.retryButton.hidden = false;
  }
}

// ---------------------------------------------------------------- interactions
function scoreFromPointerEvent(event) {
  const rect = dom.impactTrack.getBoundingClientRect();
  if (rect.width <= 0) return null;

  const lineStart = rect.left + rect.width * 0.1;
  const lineWidth = rect.width * 0.8;
  const clampedRatio = Math.max(
    0,
    Math.min(1, (event.clientX - lineStart) / lineWidth),
  );
  return Math.round(clampedRatio * 4) + 1;
}

dom.impactTrackStops.addEventListener("change", (event) => {
  const input = event.target.closest("input[type='radio']");
  if (!input) return;
  selectScoreForCurrentTag(Number(input.value));
});

dom.impactTrack.addEventListener("pointerdown", (event) => {
  if (event.button !== undefined && event.button !== 0) return;
  const score = scoreFromPointerEvent(event);
  if (score !== null) {
    state.isDraggingTrack = true;
    selectScoreForCurrentTag(score);
  }
});

window.addEventListener("pointermove", (event) => {
  if (!state.isDraggingTrack) return;
  const score = scoreFromPointerEvent(event);
  if (score !== null) {
    selectScoreForCurrentTag(score);
  }
});

window.addEventListener("pointerup", () => {
  state.isDraggingTrack = false;
});

window.addEventListener("pointercancel", () => {
  state.isDraggingTrack = false;
});

dom.stepList.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-step-index]");
  if (!btn) return;
  goToStep(Number(btn.dataset.stepIndex), true);
});

dom.mobileRailToggle.addEventListener("click", () => {
  const isOpen = dom.rail.classList.toggle("is-open");
  dom.mobileRailToggle.setAttribute("aria-expanded", String(isOpen));
  dom.mobileToggleAction.textContent = isOpen ? "Hide" : "All steps";
});

dom.stagePrevBtn.addEventListener("click", () => {
  if (state.currentStep > 0) {
    goToStep(state.currentStep - 1, true);
  }
});

dom.stageNextBtn.addEventListener("click", handleNextStep);

dom.summaryBackBtn.addEventListener("click", () => {
  goToStep(Math.max(0, state.tags.length - 1), true);
});

dom.summaryPreviewPrevBtn.addEventListener("click", () => {
  goToStep(Math.max(0, state.tags.length - 1), true);
});

dom.summaryReviewList.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-jump-step]");
  if (!btn) return;
  goToStep(Number(btn.dataset.jumpStep), true);
});

dom.submitForm.addEventListener("submit", handleAtomicSubmit);
dom.retryButton.addEventListener("click", loadReviewPage);

document.addEventListener("keydown", (event) => {
  if (dom.split.hidden || state.currentStep >= state.tags.length) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;

  const activeEl = document.activeElement;
  const tagName = activeEl ? activeEl.tagName : "";
  if (tagName === "TEXTAREA" || tagName === "SELECT") return;
  if (tagName === "INPUT" && activeEl.type !== "radio") return;

  if (event.key >= "1" && event.key <= "5") {
    event.preventDefault();
    selectScoreForCurrentTag(Number(event.key));
    return;
  }

  if (event.key === "Enter" && tagName !== "BUTTON" && tagName !== "A") {
    event.preventDefault();
    handleNextStep();
  }
});

loadReviewPage();
