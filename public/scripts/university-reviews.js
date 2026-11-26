import { getJson } from "./shared/api.js";
import { syncNavSession } from "./shared/nav.js";

const dom = {
  main: document.querySelector("#top"),
  meta: document.querySelector("#university-results-meta"),
  gate: document.querySelector("#university-results-gate"),
  resultsStatus: document.querySelector("#university-results-status"),
  resultsRetry: document.querySelector("#university-results-retry"),
  layout: document.querySelector("#university-results-layout"),

  searchInput: document.querySelector("#university-search"),
  sortSelect: document.querySelector("#university-sort"),
  universityList: document.querySelector("#university-list"),
  listEmpty: document.querySelector("#university-list-empty"),

  detail: document.querySelector("#university-detail"),
  detailShortName: document.querySelector("#university-detail-short-name"),
  detailTitle: document.querySelector("#university-detail-title"),
  detailBackBtn: document.querySelector("#university-detail-back"),
  detailCloseBtn: document.querySelector("#university-detail-close"),
  overallScore: document.querySelector("#university-overall-score"),
  overallScale: document.querySelector("#university-overall-scale"),
  raterCount: document.querySelector("#university-rater-count"),
  postsLink: document.querySelector("#university-posts-link"),
  detailStatus: document.querySelector("#university-detail-status"),
  detailRetry: document.querySelector("#university-detail-retry"),
  averagesList: document.querySelector("#university-averages"),
};

const state = {
  universities: [],
  selectedUniversityId: getUniversityIdFromUrl(),
  searchQuery: "",
  sortBy: "highest",
  detailRequestToken: 0,
};

function getUniversityIdFromUrl() {
  return new URLSearchParams(window.location.search).get("universityId");
}

function isUniversitySummary(value) {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof value.universityId === "string" &&
    typeof value.name === "string" &&
    typeof value.shortName === "string" &&
    (value.averageRating === null ||
      (typeof value.averageRating === "number" &&
        Number.isFinite(value.averageRating))) &&
    Number.isInteger(value.reviewCount) &&
    value.reviewCount >= 0
  );
}

function isCategoryAverage(value) {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof value.tagId === "string" &&
    typeof value.name === "string" &&
    typeof value.description === "string" &&
    (value.averageRating === null ||
      (typeof value.averageRating === "number" &&
        Number.isFinite(value.averageRating))) &&
    Number.isInteger(value.reviewCount) &&
    value.reviewCount >= 0
  );
}

function formatAverage(value) {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toFixed(1)
    : "—";
}

function formatRaterCount(count) {
  if (count === 0) return "No ratings yet";
  return `${count} student ${count === 1 ? "rating" : "ratings"}`;
}

function formatPostCount(count) {
  return `${count} community ${count === 1 ? "post" : "posts"} factored in`;
}

function setStatus(element, message, statusState = "") {
  element.textContent = message;
  if (statusState) {
    element.dataset.state = statusState;
  } else {
    delete element.dataset.state;
  }
}

function getFilteredAndSortedUniversities() {
  const query = state.searchQuery.trim().toLowerCase();
  const filtered = query
    ? state.universities.filter(
        (uni) =>
          uni.name.toLowerCase().includes(query) ||
          uni.shortName.toLowerCase().includes(query),
      )
    : [...state.universities];

  filtered.sort((a, b) => {
    if (state.sortBy === "name") {
      return a.name.localeCompare(b.name);
    }

    if (state.sortBy === "most-rated") {
      if (b.reviewCount !== a.reviewCount) {
        return b.reviewCount - a.reviewCount;
      }
      const scoreA = a.averageRating ?? -1;
      const scoreB = b.averageRating ?? -1;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.name.localeCompare(b.name);
    }

    // Default: "highest" (rated descending, unrated last)
    const hasA = typeof a.averageRating === "number";
    const hasB = typeof b.averageRating === "number";
    if (hasA !== hasB) return hasB ? 1 : -1;
    if (hasA && hasB && b.averageRating !== a.averageRating) {
      return b.averageRating - a.averageRating;
    }
    if (b.reviewCount !== a.reviewCount) {
      return b.reviewCount - a.reviewCount;
    }
    return a.name.localeCompare(b.name);
  });

  return filtered;
}

function renderUniversityList() {
  const items = getFilteredAndSortedUniversities();
  dom.universityList.replaceChildren();
  dom.listEmpty.hidden = items.length > 0;

  for (const university of items) {
    const listItem = document.createElement("li");
    const link = document.createElement("a");
    link.className = "university-rating-card";
    link.dataset.universityId = university.universityId;
    link.href = `./university-reviews.html?universityId=${encodeURIComponent(
      university.universityId,
    )}`;
    link.setAttribute(
      "aria-label",
      `${university.name}, ${formatAverage(university.averageRating)} out of 5, ${formatRaterCount(university.reviewCount)}`,
    );

    if (university.universityId === state.selectedUniversityId) {
      link.setAttribute("aria-current", "true");
    }

    const head = document.createElement("span");
    head.className = "university-rating-card__head";

    const dot = document.createElement("span");
    dot.className = "university-rating-card__dot";
    dot.setAttribute("aria-hidden", "true");

    const name = document.createElement("span");
    name.className = "university-rating-card__name";
    name.textContent = university.name;

    head.append(dot, name);

    const score = document.createElement("span");
    score.className = "university-rating-card__score";
    const hasRating = typeof university.averageRating === "number";
    score.textContent = formatAverage(university.averageRating);
    if (hasRating) {
      const maxSpan = document.createElement("span");
      maxSpan.className = "university-rating-card__score-max";
      maxSpan.textContent = "/ 5";
      score.append(maxSpan);
    }

    const count = document.createElement("span");
    count.className = "university-rating-card__count";
    const postCount = Number.isInteger(university.postCount)
      ? university.postCount
      : 0;
    const summaryParts = [university.shortName, formatRaterCount(university.reviewCount)];
    if (postCount > 0) {
      summaryParts.push(`${postCount} ${postCount === 1 ? "post" : "posts"}`);
    }
    count.textContent = summaryParts.join(" · ");

    link.append(head, score, count);
    listItem.append(link);
    dom.universityList.append(listItem);
  }
}

function updateSelectedCardHighlight() {
  const cards = dom.universityList.querySelectorAll(".university-rating-card");
  for (const card of cards) {
    if (card.dataset.universityId === state.selectedUniversityId) {
      card.setAttribute("aria-current", "true");
    } else {
      card.removeAttribute("aria-current");
    }
  }
}

function renderCategoryAverages(tags) {
  dom.averagesList.replaceChildren();

  if (tags.length === 0) {
    setStatus(dom.detailStatus, "There are no active review categories.");
    return;
  }

  setStatus(dom.detailStatus, "");

  for (const tag of tags) {
    const item = document.createElement("article");
    item.className = "average-item";

    const heading = document.createElement("div");
    heading.className = "average-item__head";

    const name = document.createElement("h4");
    name.className = "average-item__name";
    name.textContent = tag.name;

    const score = document.createElement("span");
    score.className = "average-item__score";
    score.textContent = formatAverage(tag.averageRating);
    heading.append(name, score);

    const description = document.createElement("p");
    description.className = "average-item__description";
    description.textContent = tag.description;

    const bar = document.createElement("div");
    bar.className = "average-item__bar";
    bar.setAttribute("aria-hidden", "true");

    const fill = document.createElement("div");
    fill.className = "average-item__fill";
    const average =
      typeof tag.averageRating === "number" ? tag.averageRating : 0;
    const ratio = Math.max(0, Math.min(1, average / 5));
    fill.style.setProperty("--bar-progress", String(ratio));
    bar.append(fill);

    const count = document.createElement("p");
    count.className = "average-item__count";
    if (tag.postCount && tag.postCount > 0) {
      count.textContent = `${formatRaterCount(tag.reviewCount)} · ${formatPostCount(tag.postCount)}`;
    } else {
      count.textContent = formatRaterCount(tag.reviewCount);
    }

    item.append(heading, description, bar, count);
    dom.averagesList.append(item);
  }
}

async function loadUniversityDetails(university, { focusTitle = false } = {}) {
  const token = ++state.detailRequestToken;

  dom.main.classList.add("has-selection");
  dom.detail.hidden = false;
  dom.detail.setAttribute("aria-busy", "true");
  dom.detailTitle.textContent = university.name;
  dom.detailShortName.textContent = university.shortName;

  const hasInitialScore = typeof university.averageRating === "number";
  dom.overallScore.textContent = formatAverage(university.averageRating);
  dom.overallScale.hidden = !hasInitialScore;
  dom.raterCount.textContent = formatRaterCount(university.reviewCount);

  dom.postsLink.hidden = false;
  dom.postsLink.href = `./posts.html?universityId=${encodeURIComponent(
    university.universityId,
  )}`;
  dom.postsLink.textContent = `Read ${university.shortName} reviews`;

  dom.averagesList.replaceChildren();
  dom.detailRetry.hidden = true;
  setStatus(dom.detailStatus, "Loading category breakdown…");

  if (focusTitle) {
    dom.detailTitle.focus();
  }

  try {
    let result;
    try {
      result = await getJson(
        `/api/scores/universities/${encodeURIComponent(university.universityId)}`,
      );
    } catch {
      result = await getJson(
        `/api/reviews/universities/${encodeURIComponent(university.universityId)}`,
      );
    }

    if (token !== state.detailRequestToken) return;

    if (!Array.isArray(result.tags) || !result.tags.every(isCategoryAverage)) {
      throw new Error("Category averages could not be loaded.");
    }

    const resolvedScore =
      result.overallRating !== undefined
        ? result.overallRating
        : university.averageRating;
    const hasScore = typeof resolvedScore === "number";
    dom.overallScore.textContent = formatAverage(resolvedScore);
    dom.overallScale.hidden = !hasScore;

    const resolvedReviewCount =
      result.totalReviewCount !== undefined
        ? result.totalReviewCount
        : university.reviewCount;
    const resolvedPostCount =
      typeof result.totalPostCount === "number" ? result.totalPostCount : 0;

    if (resolvedPostCount > 0) {
      dom.raterCount.textContent = `${formatRaterCount(resolvedReviewCount)} · ${formatPostCount(resolvedPostCount)}`;
    } else {
      dom.raterCount.textContent = formatRaterCount(resolvedReviewCount);
    }

    // Keep left list card synchronized in case a score updated
    university.averageRating = resolvedScore;
    university.reviewCount = resolvedReviewCount;
    university.postCount = resolvedPostCount;
    renderUniversityList();

    renderCategoryAverages(result.tags);
  } catch (error) {
    if (token !== state.detailRequestToken) return;
    setStatus(
      dom.detailStatus,
      error instanceof Error
        ? error.message
        : "Category averages could not be loaded.",
      "error",
    );
    dom.detailRetry.hidden = false;
  } finally {
    if (token === state.detailRequestToken) {
      dom.detail.setAttribute("aria-busy", "false");
    }
  }
}

function showUniversityNotFound() {
  dom.main.classList.add("has-selection");
  dom.detail.hidden = false;
  dom.detail.setAttribute("aria-busy", "false");
  dom.detailTitle.textContent = "University not found";
  dom.detailShortName.textContent = "";
  dom.overallScore.textContent = "—";
  dom.overallScale.hidden = true;
  dom.raterCount.textContent = "";
  dom.postsLink.hidden = true;
  dom.averagesList.replaceChildren();
  dom.detailRetry.hidden = true;
  setStatus(dom.detailStatus, "This university is not available.", "error");
}

function clearSelection({ pushHistory = true } = {}) {
  state.detailRequestToken += 1;
  state.selectedUniversityId = null;
  dom.main.classList.remove("has-selection");
  dom.detail.hidden = true;
  dom.detail.setAttribute("aria-busy", "false");
  updateSelectedCardHighlight();

  if (pushHistory) {
    const cleanUrl = `${window.location.pathname}`;
    window.history.pushState({ universityId: null }, "", cleanUrl);
  }
}

async function selectUniversity(
  universityId,
  { pushHistory = true, focusTitle = false } = {},
) {
  state.selectedUniversityId = universityId;
  updateSelectedCardHighlight();

  if (pushHistory) {
    const nextUrl = `${window.location.pathname}?universityId=${encodeURIComponent(
      universityId,
    )}`;
    window.history.pushState({ universityId }, "", nextUrl);
  }

  const matched = state.universities.find(
    (university) => university.universityId === universityId,
  );
  if (matched) {
    await loadUniversityDetails(matched, { focusTitle });
  } else {
    showUniversityNotFound();
  }
}

async function loadUniversityRatings() {
  dom.resultsRetry.hidden = true;
  dom.gate.hidden = false;
  dom.layout.hidden = true;
  setStatus(dom.resultsStatus, "Loading university ratings…");

  try {
    let result;
    try {
      result = await getJson("/api/scores/universities");
    } catch {
      result = await getJson("/api/reviews/universities");
    }

    if (
      !Array.isArray(result.universities) ||
      !result.universities.every(isUniversitySummary)
    ) {
      throw new Error("University ratings could not be loaded.");
    }

    state.universities = result.universities;

    if (state.universities.length === 0) {
      setStatus(dom.resultsStatus, "There are no universities to show yet.");
      return;
    }

    dom.meta.textContent = `${state.universities.length} ${state.universities.length === 1 ? "university" : "universities"} · 1 to 5 campus scale`;
    dom.gate.hidden = true;
    dom.layout.hidden = false;
    renderUniversityList();

    if (state.selectedUniversityId) {
      await selectUniversity(state.selectedUniversityId, {
        pushHistory: false,
        focusTitle: false,
      });
    } else {
      dom.main.classList.remove("has-selection");
      dom.detail.hidden = true;
    }
  } catch (error) {
    setStatus(
      dom.resultsStatus,
      error instanceof Error
        ? error.message
        : "University ratings could not be loaded.",
      "error",
    );
    dom.resultsRetry.hidden = false;
  }
}

// ---------------------------------------------------------------- Event Wiring
dom.universityList.addEventListener("click", (event) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }

  const card = event.target.closest(".university-rating-card");
  if (!card) return;

  event.preventDefault();
  const nextId = card.dataset.universityId;
  if (!nextId) return;

  selectUniversity(nextId, { pushHistory: true, focusTitle: true });
});

dom.detailCloseBtn.addEventListener("click", () => {
  clearSelection({ pushHistory: true });
});

dom.detailBackBtn.addEventListener("click", () => {
  clearSelection({ pushHistory: true });
});

dom.searchInput.addEventListener("input", (event) => {
  state.searchQuery = event.target.value;
  renderUniversityList();
});

dom.sortSelect.addEventListener("change", (event) => {
  state.sortBy = event.target.value;
  renderUniversityList();
});

dom.resultsRetry.addEventListener("click", loadUniversityRatings);

dom.detailRetry.addEventListener("click", () => {
  if (!state.selectedUniversityId) return;
  const matched = state.universities.find(
    (university) => university.universityId === state.selectedUniversityId,
  );
  if (matched) {
    loadUniversityDetails(matched);
  }
});

window.addEventListener("popstate", () => {
  const urlUniversityId = getUniversityIdFromUrl();
  if (urlUniversityId) {
    selectUniversity(urlUniversityId, {
      pushHistory: false,
      focusTitle: false,
    });
  } else {
    clearSelection({ pushHistory: false });
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !state.selectedUniversityId) return;
  if (window.matchMedia("(max-width: 800px)").matches) return;
  clearSelection({ pushHistory: true });
});

syncNavSession().then(({ redirected }) => {
  if (!redirected) {
    loadUniversityRatings();
  }
});
