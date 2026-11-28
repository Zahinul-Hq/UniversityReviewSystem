import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Footer } from "../components/Footer";
import { ArrowIcon } from "../components/FormField";
import { Navbar } from "../components/Navbar";
import {
  getCurrentUser,
  getJson,
  isRecord,
  redirectIfProfileIncomplete,
  type SessionUser,
} from "../lib/api";
import {
  formatAverage,
  formatPostCount,
  formatRaterCount,
} from "../lib/format";
import { usePageSetup } from "../lib/tasteKit";

type UniversitySummary = {
  universityId: string;
  name: string;
  shortName: string;
  averageRating: number | null;
  reviewCount: number;
  postCount?: number;
};

type CategoryAverage = {
  tagId: string;
  name: string;
  description: string;
  averageRating: number | null;
  reviewCount: number;
  postCount?: number;
};

type UniversityDetailResult = {
  overallRating?: number | null;
  totalReviewCount?: number;
  totalPostCount?: number;
  tags?: unknown[];
};

type SortKey = "highest" | "most-rated" | "name";

function isUniversitySummary(value: unknown): value is UniversitySummary {
  return (
    isRecord(value) &&
    typeof value.universityId === "string" &&
    typeof value.name === "string" &&
    typeof value.shortName === "string" &&
    (value.averageRating === null ||
      (typeof value.averageRating === "number" &&
        Number.isFinite(value.averageRating))) &&
    typeof value.reviewCount === "number" &&
    Number.isInteger(value.reviewCount) &&
    value.reviewCount >= 0
  );
}

function isCategoryAverage(value: unknown): value is CategoryAverage {
  return (
    isRecord(value) &&
    typeof value.tagId === "string" &&
    typeof value.name === "string" &&
    typeof value.description === "string" &&
    (value.averageRating === null ||
      (typeof value.averageRating === "number" &&
        Number.isFinite(value.averageRating))) &&
    typeof value.reviewCount === "number" &&
    Number.isInteger(value.reviewCount) &&
    value.reviewCount >= 0
  );
}

async function fetchWithFallback<T>(
  primaryPath: string,
  fallbackPath: string,
): Promise<T> {
  try {
    return await getJson<T>(primaryPath);
  } catch {
    return await getJson<T>(fallbackPath);
  }
}

export function UniversityReviewsPage() {
  usePageSetup("Chirpy: University ratings");

  const [searchParams, setSearchParams] = useSearchParams();
  const selectedUniversityId = searchParams.get("universityId");

  const [user, setUser] = useState<SessionUser | null>(null);
  const [universities, setUniversities] = useState<UniversitySummary[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("highest");

  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailTags, setDetailTags] = useState<CategoryAverage[]>([]);
  const [detailScore, setDetailScore] = useState<number | null>(null);
  const [detailReviewCount, setDetailReviewCount] = useState(0);
  const [detailPostCount, setDetailPostCount] = useState(0);

  const detailRequestTokenRef = useRef(0);
  const detailTitleRef = useRef<HTMLHeadingElement>(null);
  const shouldFocusTitleRef = useRef(false);

  const loadUniversityRatings = useCallback(async () => {
    setListLoading(true);
    setListError("");
    try {
      const result = await fetchWithFallback<{ universities?: unknown[] }>(
        "/api/scores/universities",
        "/api/reviews/universities",
      );
      if (
        !Array.isArray(result.universities) ||
        !result.universities.every(isUniversitySummary)
      ) {
        throw new Error("University ratings could not be loaded.");
      }
      setUniversities(result.universities);
    } catch (error) {
      setListError(
        error instanceof Error
          ? error.message
          : "University ratings could not be loaded.",
      );
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getCurrentUser()
      .then((current) => {
        if (cancelled) return;
        if (redirectIfProfileIncomplete(current)) return;
        setUser(current);
        void loadUniversityRatings();
      })
      .catch(() => {
        if (!cancelled) {
          setUser(null);
          void loadUniversityRatings();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadUniversityRatings]);

  const selectedUniversity = useMemo(
    () =>
      selectedUniversityId
        ? (universities.find(
            (uni) => uni.universityId === selectedUniversityId,
          ) ?? null)
        : null,
    [selectedUniversityId, universities],
  );

  const loadUniversityDetails = useCallback(
    async (university: UniversitySummary) => {
      const token = ++detailRequestTokenRef.current;

      setDetailLoading(true);
      setDetailError("");
      setDetailTags([]);
      setDetailScore(university.averageRating);
      setDetailReviewCount(university.reviewCount);
      setDetailPostCount(
        typeof university.postCount === "number" ? university.postCount : 0,
      );

      if (shouldFocusTitleRef.current) {
        shouldFocusTitleRef.current = false;
        detailTitleRef.current?.focus();
      }

      try {
        const id = encodeURIComponent(university.universityId);
        const result = await fetchWithFallback<UniversityDetailResult>(
          `/api/scores/universities/${id}`,
          `/api/reviews/universities/${id}`,
        );
        if (token !== detailRequestTokenRef.current) return;

        if (!Array.isArray(result.tags) || !result.tags.every(isCategoryAverage)) {
          throw new Error("Category averages could not be loaded.");
        }

        const resolvedScore =
          result.overallRating !== undefined
            ? result.overallRating
            : university.averageRating;
        const resolvedReviewCount =
          result.totalReviewCount !== undefined
            ? result.totalReviewCount
            : university.reviewCount;
        const resolvedPostCount =
          typeof result.totalPostCount === "number" ? result.totalPostCount : 0;

        setDetailScore(resolvedScore);
        setDetailReviewCount(resolvedReviewCount);
        setDetailPostCount(resolvedPostCount);
        setDetailTags(result.tags);

        setUniversities((prev) =>
          prev.map((item) =>
            item.universityId === university.universityId
              ? {
                  ...item,
                  averageRating: resolvedScore,
                  reviewCount: resolvedReviewCount,
                  postCount: resolvedPostCount,
                }
              : item,
          ),
        );
      } catch (error) {
        if (token !== detailRequestTokenRef.current) return;
        setDetailError(
          error instanceof Error
            ? error.message
            : "Category averages could not be loaded.",
        );
      } finally {
        if (token === detailRequestTokenRef.current) {
          setDetailLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (listLoading || !selectedUniversityId) {
      detailRequestTokenRef.current += 1;
      return;
    }
    const matched = universities.find(
      (uni) => uni.universityId === selectedUniversityId,
    );
    if (matched) {
      void loadUniversityDetails(matched);
    } else {
      setDetailLoading(false);
      setDetailTags([]);
      setDetailError("This university is not available.");
    }
    // Re-fetch only when the selected university ID changes or list finishes initial load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUniversityId, listLoading]);

  const clearSelection = useCallback(() => {
    detailRequestTokenRef.current += 1;
    setSearchParams({}, { replace: false });
  }, [setSearchParams]);

  // Escape closes selection on desktop (> 800px)
  useEffect(() => {
    if (!selectedUniversityId) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (
        typeof window.matchMedia === "function" &&
        window.matchMedia("(max-width: 800px)").matches
      ) {
        return;
      }
      clearSelection();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [clearSelection, selectedUniversityId]);

  const filteredUniversities = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = query
      ? universities.filter(
          (uni) =>
            uni.name.toLowerCase().includes(query) ||
            uni.shortName.toLowerCase().includes(query),
        )
      : [...universities];

    list.sort((a, b) => {
      if (sortBy === "name") {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === "most-rated") {
        if (b.reviewCount !== a.reviewCount) {
          return b.reviewCount - a.reviewCount;
        }
        const scoreA = a.averageRating ?? -1;
        const scoreB = b.averageRating ?? -1;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return a.name.localeCompare(b.name);
      }

      const hasA = typeof a.averageRating === "number";
      const hasB = typeof b.averageRating === "number";
      if (hasA !== hasB) return hasB ? 1 : -1;
      if (hasA && hasB && b.averageRating !== a.averageRating) {
        return (b.averageRating ?? 0) - (a.averageRating ?? 0);
      }
      if (b.reviewCount !== a.reviewCount) {
        return b.reviewCount - a.reviewCount;
      }
      return a.name.localeCompare(b.name);
    });

    return list;
  }, [searchQuery, sortBy, universities]);

  function handleSelectUniversity(
    event: MouseEvent<HTMLAnchorElement>,
    universityId: string,
  ): void {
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
    event.preventDefault();
    shouldFocusTitleRef.current = true;
    setSearchParams({ universityId });
  }

  const hasSelection = Boolean(selectedUniversityId);
  const showGate = listLoading || Boolean(listError) || universities.length === 0;
  const metaText =
    universities.length > 0
      ? `${universities.length} ${universities.length === 1 ? "university" : "universities"} · 1 to 5 campus scale`
      : "1 to 5 campus scale";

  return (
    <>
      <Navbar
        skipHref="#top"
        active="ratings"
        user={user}
        showSessionActions
      />

      <main className="pt-[var(--nav)]" id="top">
        <section
          className="page-section page-section--full"
          data-enter=""
          aria-labelledby="university-results-title"
        >
          <div className="wrap">
            <div className="flex flex-col gap-[var(--s-5)] pt-[var(--s-6)] pb-[var(--s-9)]">
              {/* Compact Context Topbar */}
              <header className="flex items-end justify-between gap-[var(--s-6)] border-b border-[var(--line)] pb-[var(--s-5)] max-lg:flex-col max-lg:items-start max-lg:gap-[var(--s-4)]">
                <div className="flex max-w-[64ch] flex-col gap-1.5">
                  <div className="flex flex-wrap items-baseline gap-x-[var(--s-4)] gap-y-[var(--s-2)]">
                    <h1
                      id="university-results-title"
                      className="font-display text-[clamp(24px,2vw,30px)] font-medium leading-[1.16] tracking-[-0.032em] text-ink"
                    >
                      University ratings
                    </h1>
                    <span
                      className="text-[length:var(--t-label)] font-normal text-support"
                      id="university-results-meta"
                    >
                      {metaText}
                    </span>
                  </div>
                  <p className="text-[length:var(--t-small)] font-normal leading-[1.5] text-support">
                    Compare overall campus scores from verified student
                    evaluations, then select a university to inspect its
                    category breakdown.
                  </p>
                </div>

                <div className="flex flex-none items-center max-sm:w-full">
                  <Link
                    className="btn btn--primary max-sm:w-full"
                    to="/rate-university"
                  >
                    <span>Rate your university</span>
                    <ArrowIcon />
                  </Link>
                </div>
              </header>

              {/* Loading / Empty / Error Gate */}
              {showGate ? (
                <div
                  className={`flex items-center justify-between gap-[var(--s-4)] rounded-[var(--r-md)] border px-[var(--s-5)] py-[var(--s-4)] text-[length:var(--t-small)] font-normal ${
                    listError
                      ? "border-[color-mix(in_oklab,#a22d25_28%,transparent)] bg-bg text-danger"
                      : "border-[var(--line)] bg-bg text-support"
                  }`}
                  id="university-results-gate"
                  role="status"
                  aria-live="polite"
                  data-state={listError ? "error" : undefined}
                >
                  <p id="university-results-status">
                    {listLoading
                      ? "Loading university ratings…"
                      : listError || "There are no universities to show yet."}
                  </p>
                  {listError ? (
                    <button
                      className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                      id="university-results-retry"
                      type="button"
                      onClick={() => {
                        void loadUniversityRatings();
                      }}
                    >
                      Try again
                    </button>
                  ) : null}
                </div>
              ) : (
                /* Two-Column Workspace */
                <div
                  className="items-start gap-[var(--s-6)] [display:grid] grid-cols-[minmax(290px,0.84fr)_minmax(0,1.16fr)] max-[800px]:grid-cols-1"
                  id="university-results-layout"
                >
                  {/* Left Column: Controls + List */}
                  <div
                    className={`flex min-w-0 flex-col gap-[var(--s-3)] ${
                      hasSelection ? "max-[800px]:hidden" : ""
                    }`}
                    id="university-list-col"
                  >
                    <div className="gap-[var(--s-2)] [display:grid] grid-cols-[minmax(0,1fr)_auto] max-sm:grid-cols-1">
                      <div>
                        <label className="sr-only" htmlFor="university-search">
                          Filter universities
                        </label>
                        <input
                          id="university-search"
                          type="search"
                          placeholder="Filter universities…"
                          autoComplete="off"
                          value={searchQuery}
                          onChange={(event) =>
                            setSearchQuery(event.target.value)
                          }
                          className="h-[40px] w-full min-w-0 rounded-[var(--r-sm)] border border-[var(--line)] bg-bg px-[var(--s-3)] text-[length:var(--t-small)] font-normal leading-[1.2] text-ink transition-colors placeholder:text-support hover:border-[var(--line-strong)] focus:border-[var(--line-strong)] max-sm:h-[44px] max-sm:text-[length:var(--t-body)]"
                        />
                      </div>
                      <div>
                        <label className="sr-only" htmlFor="university-sort">
                          Sort universities
                        </label>
                        <select
                          id="university-sort"
                          value={sortBy}
                          onChange={(event) =>
                            setSortBy(event.target.value as SortKey)
                          }
                          className="h-[40px] w-full cursor-pointer rounded-[var(--r-sm)] border border-[var(--line)] bg-bg pr-[var(--s-4)] pl-[var(--s-3)] text-[length:var(--t-small)] font-normal leading-[1.2] text-ink transition-colors hover:border-[var(--line-strong)] focus:border-[var(--line-strong)] max-sm:h-[44px] max-sm:text-[length:var(--t-body)]"
                        >
                          <option value="highest">Highest rated</option>
                          <option value="most-rated">Most rated</option>
                          <option value="name">A to Z</option>
                        </select>
                      </div>
                    </div>

                    <ul
                      className="m-0 flex list-none flex-col gap-[var(--s-2)] p-0"
                      id="university-list"
                      aria-label="Universities"
                    >
                      {filteredUniversities.map((university) => {
                        const isSelected =
                          university.universityId === selectedUniversityId;
                        const hasRating =
                          typeof university.averageRating === "number";
                        const postCount =
                          typeof university.postCount === "number" &&
                          Number.isInteger(university.postCount)
                            ? university.postCount
                            : 0;
                        const summaryParts = [
                          university.shortName,
                          formatRaterCount(university.reviewCount),
                        ];
                        if (postCount > 0) {
                          summaryParts.push(
                            `${postCount} ${postCount === 1 ? "post" : "posts"}`,
                          );
                        }

                        return (
                          <li key={university.universityId}>
                            <Link
                              to={`/university-reviews?universityId=${encodeURIComponent(
                                university.universityId,
                              )}`}
                              aria-label={`${university.name}, ${formatAverage(university.averageRating)} out of 5, ${formatRaterCount(university.reviewCount)}`}
                              aria-current={isSelected ? "true" : undefined}
                              onClick={(event) =>
                                handleSelectUniversity(
                                  event,
                                  university.universityId,
                                )
                              }
                              className={`min-h-[74px] items-center gap-x-[var(--s-4)] gap-y-1 rounded-[var(--r-md)] border px-[var(--s-4)] py-[14px] text-ink no-underline transition-[background-color,border-color] [display:grid] grid-cols-[minmax(0,1fr)_auto] ${
                                isSelected
                                  ? "border-[color-mix(in_oklab,var(--ink)_28%,transparent)] bg-surface"
                                  : "border-[var(--line)] bg-bg hover:border-[var(--line-strong)] hover:bg-[color-mix(in_oklab,var(--surface)_65%,var(--bg))]"
                              }`}
                            >
                              <span className="inline-flex min-w-0 items-center gap-[var(--s-2)]">
                                {isSelected ? (
                                  <span
                                    className="inline-block h-[7px] w-[7px] flex-none rounded-full border border-[color-mix(in_oklab,var(--ink)_25%,transparent)] bg-accent"
                                    aria-hidden="true"
                                  />
                                ) : null}
                                <span className="min-w-0 text-[15.5px] font-medium leading-[1.32] tracking-[-0.01em] text-ink">
                                  {university.name}
                                </span>
                              </span>

                              <span className="inline-flex items-baseline gap-0.5 whitespace-nowrap text-[15.5px] font-medium tabular-nums text-ink">
                                {formatAverage(university.averageRating)}
                                {hasRating ? (
                                  <span className="text-[length:var(--t-label)] font-normal text-support">
                                    / 5
                                  </span>
                                ) : null}
                              </span>

                              <span className="col-span-full text-[length:var(--t-label)] font-normal leading-[1.4] text-support">
                                {summaryParts.join(" · ")}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>

                    {filteredUniversities.length === 0 ? (
                      <p
                        className="rounded-[var(--r-md)] border border-[var(--line)] p-[var(--s-5)] text-center text-[length:var(--t-small)] font-normal text-support"
                        id="university-list-empty"
                      >
                        No universities match your filter.
                      </p>
                    ) : null}
                  </div>

                  {/* Right Column: Detail Card or Calm Desktop Empty State */}
                  <div className="min-w-0">
                    {hasSelection ? (
                      <section
                        className="min-w-0 rounded-[var(--r-lg)] border border-[var(--line)] bg-bg p-[clamp(22px,2.8vw,34px)] max-sm:p-[var(--s-4)]"
                        id="university-detail"
                        aria-labelledby="university-detail-title"
                        aria-busy={detailLoading}
                      >
                        <header className="flex items-start justify-between gap-[var(--s-4)] border-b border-[var(--line)] pb-[var(--s-4)] max-[800px]:flex-col-reverse max-[800px]:items-stretch max-[800px]:gap-[var(--s-3)]">
                          <div className="flex flex-col gap-[var(--s-2)]">
                            <p
                              className="text-[length:var(--t-label)] font-normal text-support"
                              id="university-detail-short-name"
                            >
                              {selectedUniversity?.shortName ?? ""}
                            </p>
                            <h2
                              ref={detailTitleRef}
                              id="university-detail-title"
                              tabIndex={-1}
                              className="text-[clamp(22px,1.8vw,28px)] font-medium leading-[1.2] tracking-[-0.03em] text-ink focus:outline-none"
                            >
                              {selectedUniversity?.name ??
                                "University not found"}
                            </h2>
                          </div>

                          <div className="flex flex-none items-center gap-[var(--s-2)] max-[800px]:justify-start">
                            <button
                              type="button"
                              id="university-detail-back"
                              onClick={clearSelection}
                              className="hidden min-h-[44px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[var(--r-sm)] border border-[var(--line)] bg-bg px-[var(--s-3)] text-[length:var(--t-small)] font-medium text-ink max-[800px]:inline-flex"
                            >
                              <svg
                                width="14"
                                height="14"
                                viewBox="0 0 14 14"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M11.5 7h-9" />
                                <path d="M6.5 3 2.5 7l4 4" />
                              </svg>
                              <span>All universities</span>
                            </button>

                            <button
                              type="button"
                              id="university-detail-close"
                              aria-label="Close rating breakdown"
                              title="Close"
                              onClick={clearSelection}
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--r-sm)] border border-[var(--line)] bg-bg p-0 text-support transition-colors hover:border-[var(--line-strong)] hover:bg-surface hover:text-ink max-[800px]:hidden"
                            >
                              <svg
                                width="14"
                                height="14"
                                viewBox="0 0 14 14"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                aria-hidden="true"
                              >
                                <path d="M3 3l8 8M11 3l-8 8" />
                              </svg>
                            </button>
                          </div>
                        </header>

                        <div className="flex items-end justify-between gap-[var(--s-4)] border-b border-[var(--line)] py-[var(--s-5)] max-sm:flex-col max-sm:items-start max-sm:gap-[var(--s-3)]">
                          <div className="flex flex-col gap-0.5">
                            <p className="text-[length:var(--t-label)] font-normal text-support">
                              Overall rating
                            </p>
                            <p className="inline-flex items-baseline gap-1">
                              <span
                                className="font-display text-[clamp(28px,2.8vw,38px)] font-medium leading-[1.05] tracking-[-0.035em] tabular-nums text-ink"
                                id="university-overall-score"
                              >
                                {selectedUniversity
                                  ? formatAverage(detailScore)
                                  : "—"}
                              </span>
                              {selectedUniversity &&
                              typeof detailScore === "number" ? (
                                <span
                                  className="text-[length:var(--t-body)] font-normal text-support"
                                  id="university-overall-scale"
                                >
                                  / 5
                                </span>
                              ) : null}
                            </p>
                          </div>

                          <div className="flex flex-col items-end gap-1.5 max-sm:items-start">
                            <p
                              className="text-right text-[length:var(--t-label)] font-normal leading-[1.45] text-support max-sm:text-left"
                              id="university-rater-count"
                            >
                              {selectedUniversity
                                ? detailPostCount > 0
                                  ? `${formatRaterCount(detailReviewCount)} · ${formatPostCount(detailPostCount)}`
                                  : formatRaterCount(detailReviewCount)
                                : ""}
                            </p>
                            {selectedUniversity ? (
                              <Link
                                className="link text-[length:var(--t-small)] font-medium"
                                id="university-posts-link"
                                to={`/posts?universityId=${encodeURIComponent(
                                  selectedUniversity.universityId,
                                )}`}
                              >
                                Read {selectedUniversity.shortName} reviews
                              </Link>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex flex-col gap-[var(--s-3)] pt-[var(--s-5)]">
                          <div className="flex items-baseline justify-between gap-[var(--s-3)]">
                            <h3 className="font-sans text-[length:var(--t-small)] font-medium tracking-[-0.005em] text-ink">
                              Category breakdown
                            </h3>
                            <span className="flex-none text-[length:var(--t-label)] font-normal text-support">
                              1 to 5 scale
                            </span>
                          </div>

                          {detailLoading ? (
                            <p
                              className="text-[length:var(--t-small)] font-normal text-support"
                              id="university-detail-status"
                              role="status"
                              aria-live="polite"
                            >
                              Loading category breakdown…
                            </p>
                          ) : detailError ? (
                            <>
                              <p
                                className="text-[length:var(--t-small)] font-normal text-danger"
                                id="university-detail-status"
                                role="status"
                                aria-live="polite"
                                data-state="error"
                              >
                                {detailError}
                              </p>
                              {selectedUniversity ? (
                                <button
                                  className="btn btn--secondary h-[44px] self-start px-[var(--s-3)] text-[13px]"
                                  id="university-detail-retry"
                                  type="button"
                                  onClick={() => {
                                    void loadUniversityDetails(
                                      selectedUniversity,
                                    );
                                  }}
                                >
                                  Retry breakdown
                                </button>
                              ) : null}
                            </>
                          ) : detailTags.length === 0 ? (
                            <p
                              className="text-[length:var(--t-small)] font-normal text-support"
                              id="university-detail-status"
                              role="status"
                              aria-live="polite"
                            >
                              There are no active review categories.
                            </p>
                          ) : (
                            <div
                              className="flex flex-col"
                              id="university-averages"
                              aria-live="polite"
                            >
                              {detailTags.map((tag) => {
                                const average =
                                  typeof tag.averageRating === "number"
                                    ? tag.averageRating
                                    : 0;
                                const ratio = Math.max(
                                  0,
                                  Math.min(1, average / 5),
                                );
                                return (
                                  <article
                                    key={tag.tagId}
                                    className="flex flex-col gap-[var(--s-2)] border-b border-[var(--line)] py-[var(--s-4)] first:pt-0 last:border-b-0 last:pb-0"
                                  >
                                    <div className="flex items-baseline justify-between gap-[var(--s-3)]">
                                      <h4 className="font-sans text-[15.5px] font-medium tracking-[-0.01em] text-ink">
                                        {tag.name}
                                      </h4>
                                      <span className="flex-none text-[length:var(--t-small)] font-medium tabular-nums text-ink">
                                        {formatAverage(tag.averageRating)}
                                      </span>
                                    </div>
                                    <p className="text-[length:var(--t-label)] font-normal leading-[1.48] text-support">
                                      {tag.description}
                                    </p>
                                    <div
                                      className="h-1 overflow-hidden rounded-full bg-surface"
                                      aria-hidden="true"
                                    >
                                      <div
                                        className="h-full w-full origin-left rounded-[inherit] bg-accent transition-transform duration-[280ms] ease-[var(--ease)]"
                                        style={{
                                          transform: `scaleX(${ratio})`,
                                        }}
                                      />
                                    </div>
                                    <p className="text-[length:var(--t-label)] font-normal text-support">
                                      {tag.postCount && tag.postCount > 0
                                        ? `${formatRaterCount(tag.reviewCount)} · ${formatPostCount(tag.postCount)}`
                                        : formatRaterCount(tag.reviewCount)}
                                    </p>
                                  </article>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </section>
                    ) : (
                      <div
                        className="flex flex-col gap-1.5 rounded-[var(--r-lg)] border border-[var(--line)] bg-bg p-[clamp(24px,3vw,36px)] max-[800px]:hidden"
                        id="university-detail-empty"
                      >
                        <h2 className="font-sans text-[length:var(--t-body)] font-medium tracking-[-0.01em] text-ink">
                          Select a university
                        </h2>
                        <p className="max-w-[44ch] text-[length:var(--t-small)] font-normal leading-[1.5] text-support">
                          Choose any university from the list to inspect its
                          overall rating and category breakdown.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <Footer
        heading="Add your university rating"
        lead="Verified students submit one structured 1 to 5 evaluation across every campus category."
        ctaLabel="Rate your university"
        ctaTo="/rate-university"
      />
    </>
  );
}
