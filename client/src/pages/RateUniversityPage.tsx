import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Link } from "react-router-dom";
import { Footer } from "../components/Footer";
import { ArrowIcon } from "../components/FormField";
import { Navbar } from "../components/Navbar";
import {
  getCurrentUser,
  getJson,
  getUniversityDepartments,
  postJson,
  redirectIfProfileIncomplete,
  type SessionUser,
  type UniversityDepartmentItem,
} from "../lib/api";
import {
  readSessionStorage,
  removeSessionStorage,
  writeSessionStorage,
} from "../lib/format";
import { usePageSetup } from "../lib/tasteKit";

type ReviewTag = {
  tagId: string;
  name: string;
  description: string;
  longDescription?: string | null;
  ratingRubric?: Record<string, string> | null;
};

type SubmittedRatingItem = {
  tagId: string;
  name: string;
  description: string;
  rating: number;
  isActive?: boolean;
};

type SubmittedReview = {
  submittedAt?: string;
  ratings?: SubmittedRatingItem[];
};

type ReviewMeResponse = {
  hasReviewed?: boolean;
  review?: SubmittedReview;
};

type RatingMode = "guest" | "unverified" | "eligible";

type StopMeta = {
  short: string;
  title: string;
  fallback: string;
};

const STOP_META: Record<number, StopMeta> = {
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

const SCORES = [1, 2, 3, 4, 5] as const;

function padStep(num: number): string {
  return String(num).padStart(2, "0");
}

function getStopDescription(tag: ReviewTag | undefined, score: number): string {
  const key = String(score);
  const rubricText =
    tag?.ratingRubric && typeof tag.ratingRubric[key] === "string"
      ? tag.ratingRubric[key].trim()
      : "";
  return rubricText || STOP_META[score].fallback;
}

function parseScopeGuidance(tag: ReviewTag): { chips: string[]; note: string } {
  const raw =
    typeof tag.longDescription === "string" && tag.longDescription.trim()
      ? tag.longDescription.trim()
      : tag.description || "";

  const [mainPart, boundaryPart = ""] = raw.split("||");
  const trimmedMain = mainPart.trim();
  const note = boundaryPart.trim();

  let chips: string[] = [];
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

function computeAverage(values: number[]): string | null {
  if (!values.length) return null;
  const total = values.reduce((sum, value) => sum + value, 0);
  return (total / values.length).toFixed(1);
}

function formatSubmittedDate(value: string | undefined): string {
  if (!value) return "Submitted review";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Submitted review";
  return `Submitted ${parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

function draftKey(userId: string | undefined): string {
  return userId ? `chirpy:ratingDraft:${userId}` : "";
}

function restoreDraft(
  userId: string | undefined,
  tags: ReviewTag[],
): Record<string, number> {
  const key = draftKey(userId);
  if (!key) return {};
  const raw = readSessionStorage(key);
  if (!raw) return {};

  try {
    const entries: unknown = JSON.parse(raw);
    if (!Array.isArray(entries)) return {};
    const validIds = new Set(tags.map((tag) => tag.tagId));
    const next: Record<string, number> = {};
    for (const entry of entries) {
      if (
        Array.isArray(entry) &&
        typeof entry[0] === "string" &&
        validIds.has(entry[0]) &&
        typeof entry[1] === "number" &&
        Number.isInteger(entry[1]) &&
        entry[1] >= 1 &&
        entry[1] <= 5
      ) {
        next[entry[0]] = entry[1];
      }
    }
    return next;
  } catch {
    return {};
  }
}

export function RateUniversityPage() {
  usePageSetup("Chirpy: Rate your university");

  const [user, setUser] = useState<SessionUser | null>(null);
  const [mode, setMode] = useState<RatingMode>("guest");
  const [affiliation, setAffiliation] =
    useState<UniversityDepartmentItem | null>(null);
  const [tags, setTags] = useState<ReviewTag[]>([]);
  const [selections, setSelections] = useState<Record<string, number>>({});
  const [currentStep, setCurrentStep] = useState(0);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);

  const [gateLoading, setGateLoading] = useState(true);
  const [gateMessage, setGateMessage] = useState("Loading review categories…");
  const [gateError, setGateError] = useState(false);
  const [showRetry, setShowRetry] = useState(false);

  const [stageError, setStageError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formStatus, setFormStatus] = useState<{
    text: string;
    state: "" | "error" | "success";
  }>({ text: "", state: "" });

  const [receipt, setReceipt] = useState<{
    title: string;
    message: string;
    review: SubmittedReview | undefined;
  } | null>(null);

  const trackRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const stageHeadingRef = useRef<HTMLHeadingElement>(null);
  const summaryHeadingRef = useRef<HTMLHeadingElement>(null);
  const receiptHeadingRef = useRef<HTMLHeadingElement>(null);
  const firstRadioRef = useRef<HTMLInputElement>(null);
  const pendingFocusRef = useRef<"stage" | "summary" | "receipt" | null>(null);

  const loadReviewPage = useCallback(async () => {
    setGateLoading(true);
    setGateError(false);
    setShowRetry(false);
    setGateMessage("Loading review categories…");
    setReceipt(null);

    try {
      const [tagResult, currentUser] = await Promise.all([
        getJson<{ tags?: ReviewTag[] }>("/api/reviews/tags"),
        getCurrentUser(),
      ]);

      if (redirectIfProfileIncomplete(currentUser)) return;
      setUser(currentUser);

      if (!Array.isArray(tagResult.tags) || tagResult.tags.length === 0) {
        setGateMessage("There are no active review categories right now.");
        setGateError(true);
        setGateLoading(false);
        return;
      }

      const loadedTags = tagResult.tags;
      setTags(loadedTags);
      setCurrentStep(0);
      setStageError("");

      if (!currentUser) {
        setMode("guest");
        setAffiliation(null);
        setSelections({});
        setGateLoading(false);
        return;
      }

      const [reviewStatus, deptItems] = await Promise.all([
        getJson<ReviewMeResponse>("/api/reviews/me"),
        getUniversityDepartments(),
      ]);

      const matched = deptItems.find(
        (item) =>
          item.universityDepartmentId === currentUser.universityDepartmentId,
      );
      if (!matched) {
        throw new Error("Your university affiliation could not be found.");
      }

      setAffiliation(matched);

      if (reviewStatus.hasReviewed) {
        setReceipt({
          title: "Ratings already submitted",
          message: `Your permanent evaluation for ${matched.universityName} is included in the campus category averages.`,
          review: reviewStatus.review,
        });
        setGateLoading(false);
        return;
      }

      setMode(currentUser.isVerified ? "eligible" : "unverified");
      setSelections(restoreDraft(currentUser.userId, loadedTags));
      setGateLoading(false);
    } catch (error) {
      setGateMessage(
        error instanceof Error
          ? error.message
          : "Your review workspace could not be loaded.",
      );
      setGateError(true);
      setShowRetry(true);
      setGateLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReviewPage();
  }, [loadReviewPage]);

  // Move focus cleanly after step transitions or submission
  useEffect(() => {
    const target = pendingFocusRef.current;
    if (!target) return;
    pendingFocusRef.current = null;
    if (target === "stage") stageHeadingRef.current?.focus();
    else if (target === "summary") summaryHeadingRef.current?.focus();
    else if (target === "receipt") receiptHeadingRef.current?.focus();
  }, [currentStep, receipt]);

  const activeTag = currentStep < tags.length ? tags[currentStep] : undefined;
  const isSummaryStep = tags.length > 0 && currentStep >= tags.length;
  const ratedCount = Object.keys(selections).length;
  const allRated = tags.length > 0 && ratedCount === tags.length;
  const showWorkspace = !gateLoading && !gateError && !receipt && tags.length > 0;

  const goToStep = useCallback(
    (stepIndex: number, focusHeading = false) => {
      const clamped = Math.max(0, Math.min(tags.length, stepIndex));
      setCurrentStep(clamped);
      setMobileRailOpen(false);
      setStageError("");
      setFormStatus({ text: "", state: "" });
      if (focusHeading) {
        pendingFocusRef.current = clamped >= tags.length ? "summary" : "stage";
      }
    },
    [tags.length],
  );

  const selectScoreForCurrentTag = useCallback(
    (score: number) => {
      const tag = tags[currentStep];
      if (!tag || score < 1 || score > 5) return;

      setStageError("");
      setSelections((prev) => {
        if (prev[tag.tagId] === score) return prev;
        const next = { ...prev, [tag.tagId]: score };
        const key = draftKey(user?.userId);
        if (key) {
          writeSessionStorage(key, JSON.stringify(Object.entries(next)));
        }
        return next;
      });
    },
    [currentStep, tags, user?.userId],
  );

  const handleNextStep = useCallback(() => {
    const tag = tags[currentStep];
    if (!tag) return;

    if (mode === "eligible" && selections[tag.tagId] === undefined) {
      setStageError(`Choose a rating from 1 to 5 for ${tag.name}.`);
      firstRadioRef.current?.focus();
      return;
    }

    goToStep(currentStep + 1, true);
  }, [currentStep, goToStep, mode, selections, tags]);

  // Pointer drag across the 1..5 track
  const scoreFromClientX = useCallback((clientX: number): number | null => {
    const track = trackRef.current;
    if (!track) return null;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const lineStart = rect.left + rect.width * 0.1;
    const lineWidth = rect.width * 0.8;
    const ratio = Math.max(0, Math.min(1, (clientX - lineStart) / lineWidth));
    return Math.round(ratio * 4) + 1;
  }, []);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      if (!isDraggingRef.current) return;
      const score = scoreFromClientX(event.clientX);
      if (score !== null) {
        selectScoreForCurrentTag(score);
      }
    };
    const stopDragging = () => {
      isDraggingRef.current = false;
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("pointercancel", stopDragging);
    };
  }, [scoreFromClientX, selectScoreForCurrentTag]);

  // Keyboard shortcuts: 1-5 selects score, Enter moves to next step
  useEffect(() => {
    if (!showWorkspace || isSummaryStep) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const activeEl = document.activeElement;
      const tagName = activeEl ? activeEl.tagName : "";
      if (tagName === "TEXTAREA" || tagName === "SELECT") return;
      if (
        tagName === "INPUT" &&
        (activeEl as HTMLInputElement).type !== "radio"
      ) {
        return;
      }

      if (event.key >= "1" && event.key <= "5") {
        event.preventDefault();
        selectScoreForCurrentTag(Number(event.key));
        return;
      }

      if (event.key === "Enter" && tagName !== "BUTTON" && tagName !== "A") {
        event.preventDefault();
        handleNextStep();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleNextStep, isSummaryStep, selectScoreForCurrentTag, showWorkspace]);

  function handleTrackPointerDown(
    event: ReactPointerEvent<HTMLDivElement>,
  ): void {
    if (event.button !== undefined && event.button !== 0) return;
    const score = scoreFromClientX(event.clientX);
    if (score !== null) {
      isDraggingRef.current = true;
      selectScoreForCurrentTag(score);
    }
  }

  async function refreshActiveTagsAfterMismatch(): Promise<void> {
    const tagResult = await getJson<{ tags?: ReviewTag[] }>("/api/reviews/tags");
    if (!Array.isArray(tagResult.tags) || tagResult.tags.length === 0) {
      throw new Error("There are no active review categories right now.");
    }

    const updatedTags = tagResult.tags;
    const activeIds = new Set(updatedTags.map((tag) => tag.tagId));
    const pruned: Record<string, number> = {};
    for (const [id, value] of Object.entries(selections)) {
      if (activeIds.has(id)) {
        pruned[id] = value;
      }
    }

    setTags(updatedTags);
    setSelections(pruned);
    const firstUnrated = updatedTags.findIndex(
      (tag) => pruned[tag.tagId] === undefined,
    );
    const nextStep =
      firstUnrated === -1 ? updatedTags.length : firstUnrated;
    setCurrentStep(nextStep);
    setMobileRailOpen(false);
    setStageError(
      "Active categories were updated. Rate any newly added category and submit again.",
    );
    pendingFocusRef.current = nextStep >= updatedTags.length ? "summary" : "stage";
  }

  async function handleAtomicSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode !== "eligible" || submitting) return;

    const missingIndex = tags.findIndex(
      (tag) => !Number.isInteger(selections[tag.tagId]),
    );
    if (missingIndex !== -1) {
      setFormStatus({
        text: "Every active category must be rated before submitting.",
        state: "error",
      });
      goToStep(missingIndex, true);
      return;
    }

    const ratings = tags.map((tag) => ({
      tagId: tag.tagId,
      rating: selections[tag.tagId],
    }));

    setSubmitting(true);
    setFormStatus({ text: "Sending your ratings…", state: "" });

    try {
      await postJson("/api/reviews", { ratings });
      const key = draftKey(user?.userId);
      if (key) removeSessionStorage(key);

      const submittedReview: SubmittedReview = {
        submittedAt: new Date().toISOString(),
        ratings: tags.map((tag) => ({
          tagId: tag.tagId,
          name: tag.name,
          description: tag.description,
          rating: selections[tag.tagId],
          isActive: true,
        })),
      };

      pendingFocusRef.current = "receipt";
      setReceipt({
        title: "Ratings saved",
        message: affiliation?.universityName
          ? `Your ratings across all ${ratings.length} categories have been added to ${affiliation.universityName}.`
          : `Your ratings across all ${ratings.length} categories have been recorded.`,
        review: submittedReview,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Your ratings could not be submitted.";

      if (message.includes("every active review tag")) {
        try {
          await refreshActiveTagsAfterMismatch();
          return;
        } catch {
          // Fall through to status banner
        }
      }

      setFormStatus({ text: message, state: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  const noticeText =
    tags.length > 0
      ? `About 2 min · ${tags.length} ${tags.length === 1 ? "category" : "categories"} · 1 permanent submission`
      : "About 2 min · 1 permanent submission";

  const campusLabel =
    gateLoading || gateError
      ? "Your university"
      : !user
        ? "Preview mode"
        : user.isVerified
          ? "Verified student"
          : "Affiliation pending";

  const campusName =
    gateLoading || gateError
      ? "Checking account"
      : affiliation
        ? affiliation.universityName
        : !user
          ? "Not signed in"
          : "Checking account";

  const campusDept = affiliation?.departmentName ?? "";

  const summaryAverage = useMemo(
    () =>
      computeAverage(
        tags
          .map((tag) => selections[tag.tagId])
          .filter((val): val is number => Number.isInteger(val)),
      ),
    [selections, tags],
  );

  const receiptItems = useMemo(() => {
    if (!receipt) return [];
    const submittedRatings = Array.isArray(receipt.review?.ratings)
      ? receipt.review.ratings
      : [];
    const byTagId = new Map(submittedRatings.map((item) => [item.tagId, item]));
    const ordered: {
      key: string;
      name: string;
      description: string;
      rating: number | null;
    }[] = [];
    const seen = new Set<string>();

    for (const active of tags) {
      const matched = byTagId.get(active.tagId);
      ordered.push({
        key: active.tagId,
        name: active.name,
        description: active.description,
        rating: matched ? matched.rating : null,
      });
      seen.add(active.tagId);
    }

    for (const item of submittedRatings) {
      if (!seen.has(item.tagId)) {
        ordered.push({
          key: item.tagId,
          name: item.name,
          description: item.description,
          rating: item.rating,
        });
      }
    }
    return ordered;
  }, [receipt, tags]);

  const receiptAverage = useMemo(
    () =>
      computeAverage(
        receiptItems
          .map((item) => item.rating)
          .filter((val): val is number => Number.isInteger(val)),
      ),
    [receiptItems],
  );

  const selectedScore = activeTag ? selections[activeTag.tagId] : undefined;
  const hasSelectedScore = typeof selectedScore === "number";
  const trackProgress = hasSelectedScore ? (selectedScore - 1) / 4 : 0;
  const scopeGuidance = activeTag ? parseScopeGuidance(activeTag) : null;

  return (
    <>
      <Navbar skipHref="#top" user={user} showSessionActions />

      <main className="pt-[var(--nav)]" id="top">
        <section
          className="page-section page-section--full"
          data-enter=""
          aria-labelledby="rating-title"
        >
          <div className="wrap">
            <div className="flex flex-col gap-[var(--s-5)] pt-[var(--s-6)] pb-[var(--s-9)]">
              {/* Compact Context Topbar */}
              <header className="flex items-end justify-between gap-[var(--s-6)] border-b border-[var(--line)] pb-[var(--s-5)] max-lg:flex-col max-lg:items-start max-lg:gap-[var(--s-4)]">
                <div className="flex max-w-[64ch] flex-col gap-1.5">
                  <div className="flex flex-wrap items-baseline gap-x-[var(--s-4)] gap-y-[var(--s-2)]">
                    <h1
                      id="rating-title"
                      className="font-display text-[clamp(24px,2vw,30px)] font-medium leading-[1.16] tracking-[-0.032em] text-ink"
                    >
                      Rate your university
                    </h1>
                    <span
                      className="text-[length:var(--t-label)] font-normal text-support"
                      id="rating-notice"
                    >
                      {noticeText}
                    </span>
                  </div>
                  <p
                    className="text-[length:var(--t-small)] font-normal leading-[1.5] text-support"
                    id="rating-lead"
                  >
                    Score each campus category from 1 to 5 based on your
                    day-to-day student experience, then confirm all categories
                    together.
                  </p>
                </div>

                <div
                  className="flex flex-none flex-col gap-[3px] rounded-[var(--r-md)] border border-[var(--line)] bg-bg px-[var(--s-4)] py-[var(--s-3)] text-right max-lg:text-left"
                  aria-live="polite"
                >
                  <span
                    className="text-[length:var(--t-label)] font-normal text-support"
                    id="rating-campus-label"
                  >
                    {campusLabel}
                  </span>
                  <span
                    className="text-[15px] font-medium tracking-[-0.01em] text-ink"
                    id="rating-university-name"
                  >
                    {campusName}
                  </span>
                  {campusDept ? (
                    <span
                      className="text-[length:var(--t-label)] font-normal text-support"
                      id="rating-department-name"
                    >
                      {campusDept}
                    </span>
                  ) : null}
                </div>
              </header>

              {/* Loading / Error Gate */}
              {gateLoading || gateError ? (
                <div
                  className={`flex items-center justify-between gap-[var(--s-4)] rounded-[var(--r-md)] border px-[var(--s-5)] py-[var(--s-4)] text-[length:var(--t-small)] font-normal ${
                    gateError
                      ? "border-[color-mix(in_oklab,#a22d25_28%,transparent)] bg-bg text-danger"
                      : "border-[var(--line)] bg-bg text-support"
                  }`}
                  id="rating-gate"
                  role="status"
                  aria-live="polite"
                  data-state={gateError ? "error" : undefined}
                >
                  <p id="rating-gate-message">{gateMessage}</p>
                  {showRetry ? (
                    <button
                      className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                      id="rating-retry"
                      type="button"
                      onClick={() => {
                        void loadReviewPage();
                      }}
                    >
                      Try again
                    </button>
                  ) : null}
                </div>
              ) : null}

              {/* Quiet Preview Mode Bar */}
              {showWorkspace && mode !== "eligible" ? (
                <aside
                  className="flex flex-wrap items-center justify-between gap-x-[var(--s-5)] gap-y-[var(--s-3)] rounded-[var(--r-md)] border border-[var(--line)] bg-surface px-[var(--s-4)] py-[var(--s-3)]"
                  id="rating-preview-banner"
                  aria-live="polite"
                >
                  <p className="text-[length:var(--t-small)] font-normal leading-[1.45] text-support">
                    <span id="preview-banner-text">
                      {mode === "guest"
                        ? "Preview mode — explore each category and test the 1 to 5 scale below. Sign in with a verified student account to submit."
                        : "Verify your university email to submit official 1 to 5 campus ratings — your selections below stay saved while you verify."}
                    </span>
                  </p>
                  <Link
                    className="m-link text-[length:var(--t-small)] font-medium text-ink underline decoration-[var(--line-strong)] underline-offset-4"
                    id="preview-banner-link"
                    to={mode === "guest" ? "/" : "/verify-edu"}
                  >
                    {mode === "guest"
                      ? "Sign in to rate"
                      : "Verify university email"}
                  </Link>
                </aside>
              ) : null}

              {/* Two-Column Workspace */}
              {showWorkspace ? (
                <div
                  className="items-start gap-[var(--s-7)] [display:grid] grid-cols-[minmax(280px,356px)_minmax(0,1fr)] max-lg:grid-cols-1 max-lg:gap-[var(--s-4)]"
                  id="rating-split"
                >
                  {/* Step Rail */}
                  <aside
                    className="min-w-0"
                    id="rating-rail"
                    aria-label="Category progress"
                  >
                    <button
                      type="button"
                      id="mobile-rail-toggle"
                      aria-expanded={mobileRailOpen}
                      aria-controls="rating-rail-panel"
                      onClick={() => setMobileRailOpen((prev) => !prev)}
                      className="hidden min-h-[54px] w-full cursor-pointer items-center gap-[var(--s-3)] rounded-[var(--r-md)] border border-[var(--line)] bg-bg px-[var(--s-4)] py-[var(--s-2)] text-left text-ink max-lg:[display:grid] max-lg:grid-cols-[40px_minmax(0,1fr)_auto]"
                    >
                      <span
                        className="mono inline-flex h-[30px] min-w-[36px] items-center justify-center rounded-[var(--r-sm)] bg-accent px-1.5 text-[13px] font-medium text-accent-ink"
                        id="mobile-step-num"
                      >
                        {isSummaryStep
                          ? padStep(tags.length + 1)
                          : padStep(currentStep + 1)}
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span
                          className="truncate text-[15px] font-medium text-ink"
                          id="mobile-step-title"
                        >
                          {isSummaryStep
                            ? "Confirm and submit"
                            : (activeTag?.name ?? "Category")}
                        </span>
                        <span
                          className="text-[length:var(--t-label)] font-normal text-support"
                          id="mobile-step-meta"
                        >
                          {ratedCount} of {tags.length} categories rated
                        </span>
                      </span>
                      <span
                        className="text-[length:var(--t-label)] font-normal text-support"
                        id="mobile-toggle-action"
                      >
                        {mobileRailOpen ? "Hide" : "All steps"}
                      </span>
                    </button>

                    <div
                      id="rating-rail-panel"
                      className={`${
                        mobileRailOpen
                          ? "max-lg:mt-[var(--s-2)] max-lg:block max-lg:rounded-[var(--r-md)] max-lg:border max-lg:border-[var(--line)] max-lg:bg-bg max-lg:px-[var(--s-4)] max-lg:py-[var(--s-3)]"
                          : "max-lg:hidden"
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-[var(--s-3)] pb-[var(--s-3)] text-[length:var(--t-label)] tabular-nums">
                        <span className="font-medium text-ink">Categories</span>
                        <span
                          className="font-normal text-support"
                          id="rail-rated-count"
                        >
                          {ratedCount} of {tags.length} rated
                        </span>
                      </div>

                      <ol
                        className="flex flex-col"
                        id="rating-step-list"
                      >
                        {tags.map((tag, index) => {
                          const score = selections[tag.tagId];
                          const isCurrent = currentStep === index;
                          const isDone = Number.isInteger(score);

                          const badgeClass = isCurrent
                            ? "bg-accent text-accent-ink font-medium"
                            : isDone
                              ? "bg-ink text-bg font-medium"
                              : "bg-surface text-support font-normal";

                          return (
                            <li
                              key={tag.tagId}
                              className="border-t border-[var(--line)]"
                            >
                              <button
                                type="button"
                                aria-current={isCurrent ? "step" : undefined}
                                onClick={() => goToStep(index, true)}
                                className="w-full cursor-pointer items-start gap-[var(--s-3)] rounded-[var(--r-sm)] border-0 bg-transparent px-[var(--s-1)] py-[13px] text-left transition-colors [display:grid] grid-cols-[44px_minmax(0,1fr)] hover:bg-[color-mix(in_oklab,var(--surface)_70%,transparent)] focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-ink"
                              >
                                <span
                                  className={`mono inline-flex h-[30px] min-w-[36px] items-center justify-center rounded-[var(--r-sm)] px-1.5 text-[13px] ${badgeClass}`}
                                >
                                  {padStep(index + 1)}
                                </span>
                                <span className="flex min-w-0 flex-col gap-[3px]">
                                  <span className="text-[15.5px] font-medium leading-[1.32] tracking-[-0.01em] text-ink">
                                    {tag.name}
                                  </span>
                                  <span
                                    className={`line-clamp-2 text-[length:var(--t-label)] font-normal leading-[1.45] ${
                                      isDone && !isCurrent
                                        ? "text-[color-mix(in_oklab,var(--ink)_66%,var(--bg))]"
                                        : "text-support"
                                    }`}
                                  >
                                    {isDone
                                      ? `${score} of 5 · ${STOP_META[score].title}`
                                      : tag.description}
                                  </span>
                                </span>
                              </button>
                            </li>
                          );
                        })}

                        <li className="border-y border-[var(--line)]">
                          <button
                            type="button"
                            aria-current={isSummaryStep ? "step" : undefined}
                            onClick={() => goToStep(tags.length, true)}
                            className="w-full cursor-pointer items-start gap-[var(--s-3)] rounded-[var(--r-sm)] border-0 bg-transparent px-[var(--s-1)] py-[13px] text-left transition-colors [display:grid] grid-cols-[44px_minmax(0,1fr)] hover:bg-[color-mix(in_oklab,var(--surface)_70%,transparent)] focus-visible:outline focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-ink"
                          >
                            <span
                              className={`mono inline-flex h-[30px] min-w-[36px] items-center justify-center rounded-[var(--r-sm)] px-1.5 text-[13px] ${
                                isSummaryStep
                                  ? "bg-accent text-accent-ink font-medium"
                                  : allRated
                                    ? "bg-ink text-bg font-medium"
                                    : "bg-surface text-support font-normal"
                              }`}
                            >
                              {padStep(tags.length + 1)}
                            </span>
                            <span className="flex min-w-0 flex-col gap-[3px]">
                              <span className="text-[15.5px] font-medium leading-[1.32] tracking-[-0.01em] text-ink">
                                Confirm and submit
                              </span>
                              <span
                                className={`line-clamp-2 text-[length:var(--t-label)] font-normal leading-[1.45] ${
                                  allRated && !isSummaryStep
                                    ? "text-[color-mix(in_oklab,var(--ink)_66%,var(--bg))]"
                                    : "text-support"
                                }`}
                              >
                                {allRated
                                  ? `All ${tags.length} categories rated`
                                  : `${ratedCount} of ${tags.length} rated · All required`}
                              </span>
                            </span>
                          </button>
                        </li>
                      </ol>
                    </div>
                  </aside>

                  {/* Right Stage */}
                  <div className="min-w-0">
                    {!isSummaryStep && activeTag && scopeGuidance ? (
                      <section
                        className="flex flex-col gap-[var(--s-5)] rounded-[var(--r-lg)] border border-[var(--line)] bg-bg p-[clamp(24px,3vw,36px)] max-sm:p-[var(--s-4)]"
                        id="rating-category-card"
                        aria-labelledby="stage-tag-name"
                      >
                        <header className="flex flex-col gap-1.5">
                          <div className="flex items-baseline justify-between gap-[var(--s-3)] text-[length:var(--t-label)] font-normal tabular-nums text-support">
                            <span id="stage-step-eyebrow">
                              Category {currentStep + 1} of {tags.length}
                            </span>
                            <span
                              id="stage-rated-pill"
                              data-rated={hasSelectedScore ? "true" : undefined}
                              className={
                                hasSelectedScore
                                  ? "font-medium text-ink"
                                  : undefined
                              }
                            >
                              {hasSelectedScore
                                ? `${selectedScore} of 5 · ${STOP_META[selectedScore].title}`
                                : "Select 1 to 5"}
                            </span>
                          </div>
                          <h2
                            ref={stageHeadingRef}
                            className="font-display text-[clamp(24px,2.1vw,30px)] font-medium leading-[1.16] tracking-[-0.032em] text-ink focus:outline-none"
                            id="stage-tag-name"
                            tabIndex={-1}
                          >
                            {activeTag.name}
                          </h2>
                          <p
                            className="max-w-[58ch] text-[15px] font-normal leading-[1.5] text-support"
                            id="stage-tag-short"
                          >
                            {activeTag.description}
                          </p>
                        </header>

                        {/* Scope Chips */}
                        <div className="flex flex-col gap-[var(--s-3)] border-t border-[var(--line)] pt-[var(--s-4)]">
                          <p className="text-[length:var(--t-small)] font-medium tracking-[-0.005em] text-ink">
                            What counts in this category
                          </p>
                          <ul
                            className="m-0 flex list-none flex-wrap gap-[var(--s-2)] p-0"
                            id="stage-scope-chips"
                            aria-label="Topics included in this category"
                          >
                            {scopeGuidance.chips.map((chip) => (
                              <li
                                key={chip}
                                className="rating-scope-chip inline-flex min-h-[32px] items-center gap-[7px] rounded-full border border-[var(--line)] bg-bg px-3 py-1 text-[13.5px] font-normal leading-[1.35] text-[color-mix(in_oklab,var(--ink)_86%,var(--bg))]"
                              >
                                {chip}
                              </li>
                            ))}
                          </ul>
                          {scopeGuidance.note ? (
                            <p
                              className="text-[length:var(--t-label)] font-normal leading-[1.48] text-support"
                              id="stage-scope-note"
                            >
                              Note: {scopeGuidance.note}
                            </p>
                          ) : null}
                        </div>

                        {/* Interactive 1–5 Scale */}
                        <fieldset
                          className="m-0 flex min-w-0 flex-col gap-[var(--s-4)] border-0 border-t border-[var(--line)] px-0 pt-[var(--s-4)] pb-0"
                          id="impact-fieldset"
                        >
                          <legend
                            className="mb-0.5 p-0 text-[length:var(--t-small)] font-medium tracking-[-0.005em] text-ink"
                            id="impact-legend"
                          >
                            Choose a stop from 1 to 5
                          </legend>

                          <div
                            className="flex items-center justify-between gap-[var(--s-2)] text-[length:var(--t-label)] font-normal text-support"
                            aria-hidden="true"
                          >
                            <span>1 · Major gap</span>
                            <span className="max-sm:hidden">3 · Mixed</span>
                            <span>5 · Standout strength</span>
                          </div>

                          <div
                            ref={trackRef}
                            className="relative select-none py-[var(--s-1)] touch-pan-y"
                            id="impact-track"
                            role="radiogroup"
                            aria-labelledby="impact-legend"
                            onPointerDown={handleTrackPointerDown}
                          >
                            <div
                              className="pointer-events-none absolute top-[22px] right-[10%] left-[10%] h-px bg-[var(--line-strong)]"
                              aria-hidden="true"
                            >
                              <div
                                className="h-full w-full origin-left bg-[color-mix(in_oklab,var(--ink)_55%,transparent)] transition-transform duration-[var(--dur)] ease-[var(--ease)]"
                                id="impact-track-fill"
                                style={{
                                  transform: `scaleX(${trackProgress})`,
                                }}
                              />
                            </div>

                            <div
                              className="relative z-[1] gap-[var(--s-1)] [display:grid] grid-cols-5"
                              id="impact-track-stops"
                            >
                              {SCORES.map((score) => {
                                const meta = STOP_META[score];
                                const isSelected = selectedScore === score;
                                const isPassed =
                                  hasSelectedScore && score < selectedScore;

                                const nodeClass = isSelected
                                  ? "border-[color-mix(in_oklab,var(--ink)_45%,transparent)] bg-accent text-accent-ink font-medium"
                                  : isPassed
                                    ? "border-[color-mix(in_oklab,var(--ink)_35%,transparent)] bg-surface text-ink font-normal"
                                    : "border-[var(--line-strong)] bg-bg text-support font-normal group-hover:border-ink group-hover:text-ink";

                                return (
                                  <label
                                    key={score}
                                    data-score={score}
                                    className="impact-stop group relative min-h-[44px] cursor-pointer justify-items-center gap-[var(--s-2)] [display:grid]"
                                  >
                                    <input
                                      ref={
                                        score === 1 ? firstRadioRef : undefined
                                      }
                                      type="radio"
                                      name={`rating-stop-${activeTag.tagId}`}
                                      value={score}
                                      checked={isSelected}
                                      aria-label={`${score} out of 5, ${meta.title}: ${getStopDescription(activeTag, score)}`}
                                      onChange={() =>
                                        selectScoreForCurrentTag(score)
                                      }
                                      className="sr-only"
                                    />
                                    <span
                                      className={`impact-stop__node flex h-9 w-9 items-center justify-center rounded-full border text-[length:var(--t-small)] leading-none tabular-nums transition-[background-color,border-color,color] duration-[var(--dur)] ease-[var(--ease)] ${nodeClass}`}
                                      aria-hidden="true"
                                    >
                                      {score}
                                    </span>
                                    <span
                                      className={`text-center text-[length:var(--t-label)] leading-[1.25] ${
                                        isSelected
                                          ? "font-medium text-ink"
                                          : "font-normal text-support"
                                      }`}
                                      aria-hidden="true"
                                    >
                                      {meta.short}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>

                          {/* Verdict Box */}
                          <div
                            className="flex flex-col gap-1 rounded-[var(--r-md)] border border-[var(--line)] bg-surface p-[var(--s-4)]"
                            id="impact-verdict"
                            aria-live="polite"
                            data-selected={
                              hasSelectedScore ? "true" : undefined
                            }
                          >
                            <p
                              className={`text-[length:var(--t-small)] font-medium ${
                                hasSelectedScore
                                  ? "text-ink"
                                  : "text-[color-mix(in_oklab,var(--ink)_74%,var(--bg))]"
                              }`}
                              id="impact-verdict-title"
                            >
                              {hasSelectedScore
                                ? `${selectedScore} of 5 · ${STOP_META[selectedScore].title}`
                                : "What your score represents"}
                            </p>
                            <p
                              className={`text-[13.5px] font-normal leading-[1.52] ${
                                hasSelectedScore
                                  ? "text-[color-mix(in_oklab,var(--ink)_72%,var(--bg))]"
                                  : "text-support"
                              }`}
                              id="impact-verdict-desc"
                            >
                              {hasSelectedScore
                                ? getStopDescription(activeTag, selectedScore)
                                : "Tap or slide across the 5 stops above to compare what each rating means before moving to the next category."}
                            </p>
                          </div>

                          {stageError ? (
                            <p
                              className="chirpy-field-error text-[13px]"
                              id="stage-error"
                              role="alert"
                            >
                              {stageError}
                            </p>
                          ) : null}
                        </fieldset>

                        <footer className="flex items-center justify-between gap-[var(--s-3)] border-t border-[var(--line)] pt-[var(--s-4)] max-sm:flex-col-reverse max-sm:items-stretch">
                          <button
                            type="button"
                            className="btn btn--secondary max-sm:w-full"
                            id="stage-prev-btn"
                            disabled={currentStep === 0}
                            onClick={() => goToStep(currentStep - 1, true)}
                          >
                            Previous
                          </button>
                          <span className="text-[length:var(--t-label)] font-normal text-support max-lg:hidden">
                            Keys 1–5 to select · Enter for next
                          </span>
                          <button
                            type="button"
                            className="btn btn--primary max-sm:w-full"
                            id="stage-next-btn"
                            onClick={handleNextStep}
                          >
                            <span id="stage-next-label">
                              {currentStep === tags.length - 1
                                ? "Review ratings"
                                : "Next category"}
                            </span>
                            <ArrowIcon />
                          </button>
                        </footer>
                      </section>
                    ) : (
                      /* Final Summary Check Step */
                      <section
                        className="flex flex-col gap-[var(--s-5)] rounded-[var(--r-lg)] border border-[var(--line)] bg-bg p-[clamp(24px,3vw,36px)] max-sm:p-[var(--s-4)]"
                        id="rating-summary-card"
                        aria-labelledby="summary-title"
                      >
                        <header className="flex flex-col gap-1.5">
                          <div className="flex items-baseline justify-between gap-[var(--s-3)] text-[length:var(--t-label)] font-normal tabular-nums text-support">
                            <span id="summary-eyebrow">Final check</span>
                            <span id="summary-overall-note">
                              {ratedCount} of {tags.length} rated
                            </span>
                          </div>
                          <h2
                            ref={summaryHeadingRef}
                            className="font-display text-[clamp(24px,2.1vw,30px)] font-medium leading-[1.16] tracking-[-0.032em] text-ink focus:outline-none"
                            id="summary-title"
                            tabIndex={-1}
                          >
                            Confirm your category ratings
                          </h2>
                          <p className="max-w-[58ch] text-[15px] font-normal leading-[1.5] text-support">
                            All categories submit together in one atomic review.
                            Partial ratings are never saved.
                          </p>
                        </header>

                        <div className="flex items-baseline justify-between gap-[var(--s-4)] rounded-[var(--r-md)] border border-[var(--line)] bg-surface px-[var(--s-4)] py-[var(--s-3)] text-[length:var(--t-small)] font-medium text-ink">
                          <span>Your overall average</span>
                          <span
                            className="font-display text-[22px] font-medium tracking-[-0.025em] tabular-nums text-ink"
                            id="summary-overall-score"
                          >
                            {summaryAverage ? `${summaryAverage} / 5.0` : "—"}
                          </span>
                        </div>

                        <ul
                          className="m-0 flex list-none flex-col p-0"
                          id="summary-review-list"
                          aria-label="Selected category ratings"
                        >
                          {tags.map((tag, index) => {
                            const score = selections[tag.tagId];
                            const hasScore = Number.isInteger(score);
                            return (
                              <li
                                key={tag.tagId}
                                className="gap-x-[var(--s-5)] gap-y-[3px] border-t border-[var(--line)] py-3.5 last:border-b [display:grid] grid-cols-[minmax(0,1fr)_auto] max-sm:grid-cols-1 max-sm:gap-[var(--s-2)]"
                              >
                                <span className="text-[15.5px] font-medium tracking-[-0.01em] text-ink">
                                  {tag.name}
                                </span>
                                <p
                                  className={`col-start-1 text-[length:var(--t-label)] font-normal leading-[1.48] ${
                                    hasScore ? "text-support" : "text-danger"
                                  }`}
                                >
                                  {hasScore
                                    ? getStopDescription(tag, score)
                                    : "Rating required before submitting."}
                                </p>
                                <div className="col-start-2 row-span-2 row-start-1 flex items-center gap-[var(--s-3)] self-center whitespace-nowrap text-[length:var(--t-small)] font-medium tabular-nums text-ink max-sm:col-start-1 max-sm:row-span-1 max-sm:row-start-auto max-sm:justify-between">
                                  <span>
                                    {hasScore
                                      ? `${score} of 5 · ${STOP_META[score].title}`
                                      : "Unrated"}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => goToStep(index, true)}
                                    className="cursor-pointer border-0 bg-transparent p-0 text-[length:var(--t-label)] font-normal leading-[1.4] text-support underline decoration-[var(--line-strong)] underline-offset-4 hover:text-ink hover:decoration-current max-sm:inline-flex max-sm:min-h-[44px] max-sm:items-center"
                                  >
                                    {hasScore ? "Change" : "Rate"}
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>

                        {mode === "eligible" ? (
                          <form
                            className="flex flex-col gap-[var(--s-3)]"
                            id="rating-submit-form"
                            noValidate
                            onSubmit={(event) => {
                              void handleAtomicSubmit(event);
                            }}
                          >
                            <div className="flex items-center justify-between gap-[var(--s-3)] border-t border-[var(--line)] pt-[var(--s-4)] max-sm:flex-col-reverse max-sm:items-stretch">
                              <button
                                type="button"
                                className="btn btn--secondary max-sm:w-full"
                                id="summary-back-btn"
                                onClick={() =>
                                  goToStep(Math.max(0, tags.length - 1), true)
                                }
                              >
                                Previous
                              </button>
                              <button
                                type="submit"
                                className="btn btn--primary max-sm:w-full"
                                id="rating-submit"
                                disabled={!allRated || submitting}
                              >
                                <span id="rating-submit-label">
                                  Submit {tags.length} ratings
                                </span>
                                <ArrowIcon />
                              </button>
                            </div>
                            <p
                              className="chirpy-status text-[length:var(--t-small)]"
                              id="rating-form-status"
                              role="status"
                              aria-live="polite"
                              data-state={formStatus.state || undefined}
                            >
                              {formStatus.text}
                            </p>
                          </form>
                        ) : (
                          <div
                            className="flex flex-col gap-[var(--s-3)]"
                            id="summary-preview-lock"
                          >
                            <p
                              className="text-[length:var(--t-small)] font-normal leading-[1.5] text-support"
                              id="summary-preview-lock-text"
                            >
                              {mode === "guest"
                                ? "Sign in with a verified student account to submit your permanent campus ratings."
                                : "Verify your university email to submit official campus scores — your ratings stay saved on this browser while you verify."}
                            </p>
                            <div className="flex items-center justify-between gap-[var(--s-3)] border-t border-[var(--line)] pt-[var(--s-4)] max-sm:flex-col-reverse max-sm:items-stretch">
                              <button
                                type="button"
                                className="btn btn--secondary max-sm:w-full"
                                id="summary-preview-prev-btn"
                                onClick={() =>
                                  goToStep(Math.max(0, tags.length - 1), true)
                                }
                              >
                                Previous
                              </button>
                              <Link
                                className="btn btn--primary max-sm:w-full"
                                id="summary-preview-cta"
                                to={mode === "guest" ? "/" : "/verify-edu"}
                              >
                                <span id="summary-preview-cta-label">
                                  {mode === "guest"
                                    ? "Sign in to rate"
                                    : "Verify university email"}
                                </span>
                                <ArrowIcon />
                              </Link>
                            </div>
                          </div>
                        )}
                      </section>
                    )}
                  </div>
                </div>
              ) : null}

              {/* Submitted / Returning Student Read-Only Receipt */}
              {receipt ? (
                <section
                  className="mx-auto flex w-full max-w-[780px] flex-col gap-[var(--s-6)] rounded-[var(--r-lg)] border border-[var(--line)] bg-bg p-[clamp(24px,3vw,38px)] max-sm:p-[var(--s-4)]"
                  id="rating-complete"
                  aria-labelledby="rating-complete-title"
                >
                  <header className="flex items-start justify-between gap-[var(--s-5)] border-b border-[var(--line)] pb-[var(--s-5)] max-sm:flex-col">
                    <div className="flex flex-col gap-1.5">
                      <p
                        className="text-[length:var(--t-label)] font-normal text-support"
                        id="rating-complete-date"
                      >
                        {formatSubmittedDate(receipt.review?.submittedAt)}
                      </p>
                      <h2
                        ref={receiptHeadingRef}
                        className="font-display text-[clamp(24px,2.1vw,30px)] font-medium leading-[1.16] tracking-[-0.032em] text-ink focus:outline-none"
                        id="rating-complete-title"
                        tabIndex={-1}
                      >
                        {receipt.title}
                      </h2>
                      <p
                        className="max-w-[58ch] text-[15px] font-normal leading-[1.5] text-support"
                        id="rating-complete-message"
                      >
                        {receipt.message}
                      </p>
                    </div>
                    <div className="flex flex-none flex-col gap-0.5 rounded-[var(--r-md)] border border-[var(--line)] bg-surface px-[var(--s-4)] py-[var(--s-3)] text-right text-[length:var(--t-label)] font-normal text-support max-sm:w-full max-sm:text-left">
                      <span>Your average</span>
                      <span
                        className="font-display text-[22px] font-medium tracking-[-0.025em] tabular-nums text-ink"
                        id="rating-receipt-overall"
                      >
                        {receiptAverage ? `${receiptAverage} / 5.0` : "—"}
                      </span>
                    </div>
                  </header>

                  <div className="flex flex-col" id="rating-receipt-list">
                    {receiptItems.map((item) => {
                      const hasRating =
                        typeof item.rating === "number" &&
                        Number.isInteger(item.rating);
                      return (
                        <article
                          key={item.key}
                          className="flex flex-col gap-[var(--s-2)] border-b border-[var(--line)] py-[var(--s-4)] first:pt-0 last:border-b-0 last:pb-0"
                        >
                          <div className="flex items-baseline justify-between gap-[var(--s-3)]">
                            <h3 className="font-sans text-[length:var(--t-body)] font-medium tracking-[-0.01em] text-ink">
                              {item.name}
                            </h3>
                            <span className="flex-none text-[length:var(--t-small)] font-medium tabular-nums text-ink">
                              {hasRating && item.rating !== null
                                ? `${item.rating} of 5 · ${STOP_META[item.rating].title}`
                                : "Added after your review"}
                            </span>
                          </div>
                          <p className="text-[length:var(--t-label)] font-normal leading-[1.48] text-support">
                            {item.description}
                          </p>
                          <div
                            className="h-1 overflow-hidden rounded-full bg-surface"
                            aria-hidden="true"
                          >
                            <div
                              className="h-full rounded-[inherit] bg-accent"
                              style={{
                                width:
                                  hasRating && item.rating !== null
                                    ? `${(item.rating / 5) * 100}%`
                                    : "0%",
                              }}
                            />
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  <footer className="flex flex-wrap items-center gap-[var(--s-3)] border-t border-[var(--line)] pt-[var(--s-4)] max-sm:flex-col-reverse max-sm:items-stretch">
                    <Link
                      className="btn btn--primary max-sm:w-full"
                      id="receipt-ratings-link"
                      to={
                        affiliation?.universityId
                          ? `/university-reviews?universityId=${encodeURIComponent(
                              affiliation.universityId,
                            )}`
                          : "/university-reviews"
                      }
                    >
                      <span>See university ratings</span>
                      <ArrowIcon />
                    </Link>
                    <Link
                      className="btn btn--secondary max-sm:w-full"
                      to="/posts"
                    >
                      Browse reviews
                    </Link>
                  </footer>
                </section>
              ) : null}
            </div>
          </div>
        </section>
      </main>

      <Footer
        heading="Compare university ratings"
        lead="See how students score academics, faculty, facilities, and campus culture across universities."
        ctaLabel="See university ratings"
        ctaTo="/university-reviews"
      />
    </>
  );
}
