import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from "react";
import {
  SearchableFilterSelect,
  type SearchableSelectOption,
} from "./SearchableFilterSelect";

export type PostTagOption = {
  tagId: string;
  name: string;
};

export type SentimentFilter = "" | "positive" | "neutral" | "negative";
export type SortOption = "newest" | "top";

type PostsFilterRailProps = {
  universities: ReadonlyArray<SearchableSelectOption>;
  departments: ReadonlyArray<SearchableSelectOption>;
  activeTags: ReadonlyArray<PostTagOption>;
  universityId: string;
  departmentId: string;
  sentiment: SentimentFilter;
  tagId: string;
  sort: SortOption;
  onUniversityChange: (nextUniversityId: string) => void;
  onDepartmentChange: (nextDepartmentId: string) => void;
  onSentimentChange: (nextSentiment: SentimentFilter) => void;
  onTagChange: (nextTagId: string) => void;
  onSortChange: (nextSort: SortOption) => void;
  onReset: () => void;
};

const SENTIMENT_OPTIONS: ReadonlyArray<{
  value: SentimentFilter;
  label: string;
  dotIdle: string;
  dotActive: string;
}> = [
  { value: "", label: "All", dotIdle: "", dotActive: "" },
  {
    value: "positive",
    label: "Positive",
    dotIdle: "bg-success",
    dotActive: "bg-accent",
  },
  {
    value: "neutral",
    label: "Neutral",
    dotIdle: "bg-support",
    dotActive: "bg-white/65",
  },
  {
    value: "negative",
    label: "Negative",
    dotIdle: "bg-danger",
    dotActive: "bg-[#ff8787]",
  },
];

const SORT_OPTIONS: ReadonlyArray<{ value: SortOption; label: string }> = [
  { value: "newest", label: "Newest" },
  { value: "top", label: "Top voted" },
];

export function PostsFilterRail({
  universities,
  departments,
  activeTags,
  universityId,
  departmentId,
  sentiment,
  tagId,
  sort,
  onUniversityChange,
  onDepartmentChange,
  onSentimentChange,
  onTagChange,
  onSortChange,
  onReset,
}: PostsFilterRailProps): ReactElement {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [topicsOpen, setTopicsOpen] = useState(false);
  const topicContainerRef = useRef<HTMLDivElement>(null);
  const topicToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!topicsOpen) return;

    function handleOutsidePointer(event: MouseEvent): void {
      if (
        topicContainerRef.current &&
        !topicContainerRef.current.contains(event.target as Node)
      ) {
        setTopicsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.preventDefault();
        setTopicsOpen(false);
        topicToggleRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handleOutsidePointer);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsidePointer);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [topicsOpen]);

  const selectedTag = useMemo(
    () => activeTags.find((item) => item.tagId === tagId) ?? null,
    [activeTags, tagId],
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (universityId) count += 1;
    if (departmentId) count += 1;
    if (sentiment) count += 1;
    if (tagId) count += 1;
    if (sort !== "newest") count += 1;
    return count;
  }, [departmentId, sentiment, sort, tagId, universityId]);

  const hasActiveFilters = activeFilterCount > 0;

  const mobileSummary = useMemo(() => {
    const parts: string[] = [];
    if (universityId) {
      const match = universities.find((item) => item.value === universityId);
      if (match) parts.push(match.secondary || match.label);
    }
    if (departmentId) {
      const match = departments.find((item) => item.value === departmentId);
      if (match) parts.push(match.secondary || match.label);
    }
    if (sentiment) {
      parts.push(sentiment.charAt(0).toUpperCase() + sentiment.slice(1));
    }
    if (selectedTag) {
      parts.push(selectedTag.name);
    }
    const sortLabel = sort === "top" ? "Top voted" : "Newest";
    return parts.length > 0
      ? `${parts.join(" · ")} · ${sortLabel}`
      : `All reviews · ${sortLabel}`;
  }, [
    departmentId,
    departments,
    selectedTag,
    sentiment,
    sort,
    universities,
    universityId,
  ]);

  return (
    <aside
      className="min-w-0 sm:sticky sm:top-[calc(var(--nav)+var(--s-4))]"
      aria-label="Filter reviews"
    >
      {/* Mobile collapsible trigger bar (< 640px) */}
      <button
        type="button"
        id="mobile-filter-toggle"
        aria-expanded={mobileOpen}
        aria-controls="posts-filter-panel"
        onClick={() => setMobileOpen((prev) => !prev)}
        className="hidden min-h-[44px] w-full cursor-pointer items-center justify-between gap-[var(--s-3)] rounded-[var(--r-md)] border border-[var(--line)] bg-bg px-[var(--s-3)] py-[var(--s-2)] text-left text-ink transition-colors duration-150 hover:border-[var(--line-strong)] max-sm:flex"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-center gap-[var(--s-2)]">
            <svg
              width="15"
              height="15"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="flex-none text-support"
            >
              <path d="M2 4h12M4.5 8h7M6.5 12h3" />
            </svg>
            <span className="text-[length:var(--t-small)] font-medium text-ink">
              Filters
            </span>
            {hasActiveFilters ? (
              <span
                className="mono inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-[var(--r-sm)] bg-accent px-1.5 text-[length:var(--t-label)] font-medium tabular-nums text-accent-ink"
                id="mobile-filter-count"
              >
                {activeFilterCount}
              </span>
            ) : null}
          </span>
          <span className="truncate text-[length:var(--t-label)] font-normal text-support">
            {mobileSummary}
          </span>
        </span>
        <span className="flex flex-none items-center gap-[var(--s-1)] text-[length:var(--t-label)] font-medium text-support">
          <span>{mobileOpen ? "Hide" : "Show"}</span>
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={`transition-transform duration-150 motion-reduce:transition-none ${
              mobileOpen ? "rotate-180" : ""
            }`}
          >
            <path d="M4 6l4 4 4-4" />
          </svg>
        </span>
      </button>

      {/* Filter controls panel: quiet borderless sticky rail on sm+, collapsible card on mobile */}
      <div
        id="posts-filter-panel"
        className={
          mobileOpen
            ? "max-sm:mt-[var(--s-2)] max-sm:block max-sm:rounded-[var(--r-md)] max-sm:border max-sm:border-[var(--line)] max-sm:bg-bg max-sm:px-[var(--s-4)] max-sm:py-[var(--s-3)]"
            : "max-sm:hidden"
        }
      >
        <div className="flex items-center justify-between gap-[var(--s-2)] pb-[var(--s-2)]">
          <div className="flex items-center gap-[var(--s-2)]">
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="flex-none text-support max-sm:hidden"
            >
              <path d="M2 4h12M4.5 8h7M6.5 12h3" />
            </svg>
            <span className="font-sans text-[length:var(--t-label)] font-medium text-ink max-sm:hidden">
              Filters
            </span>
            <span
              className="hidden text-[length:var(--t-label)] font-medium text-support max-sm:inline"
              aria-hidden="true"
            >
              Refine reviews
            </span>
            {hasActiveFilters ? (
              <span
                className="mono inline-flex h-[20px] min-w-[20px] items-center justify-center rounded-[var(--r-sm)] bg-accent px-1.5 text-[length:var(--t-label)] font-medium tabular-nums text-accent-ink max-sm:hidden"
                id="rail-filter-count"
                aria-label={`${activeFilterCount} active ${
                  activeFilterCount === 1 ? "filter" : "filters"
                }`}
              >
                {activeFilterCount}
              </span>
            ) : null}
          </div>
          <button
            className="inline-flex min-h-[28px] cursor-pointer items-center gap-[var(--s-1)] border-0 bg-transparent px-[var(--s-1)] text-[length:var(--t-label)] font-normal text-support transition-colors duration-150 hover:text-ink disabled:cursor-default disabled:opacity-40 max-lg:min-h-[44px]"
            id="filter-reset-btn"
            type="button"
            disabled={!hasActiveFilters}
            onClick={onReset}
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2.5 8a5.5 5.5 0 1 0 1.4-3.7L2.5 5.8" />
              <path d="M2.5 2.5v3.3h3.3" />
            </svg>
            <span className="underline decoration-[var(--line-strong)] underline-offset-4">
              Reset
            </span>
          </button>
        </div>

        {/* Sort */}
        <div className="flex flex-col gap-[var(--s-1)] border-t border-[var(--line)] py-[var(--s-2)]">
          <span
            id="filter-sort-label"
            className="inline-flex items-center gap-[var(--s-2)] text-[length:var(--t-label)] font-medium text-ink"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="flex-none text-support"
            >
              <path d="M5 3v10M5 3 2.8 5.2M5 3l2.2 2.2M11 13V3M11 13l-2.2-2.2M11 13l2.2-2.2" />
            </svg>
            <span>Sort by</span>
          </span>
          <div
            role="group"
            aria-labelledby="filter-sort-label"
            className="[display:grid] grid-cols-2 gap-[var(--s-1)] rounded-[var(--r-sm)] border border-[var(--line)] bg-surface p-[3px] max-lg:gap-[var(--s-2)] max-lg:p-[var(--s-1)]"
          >
            {SORT_OPTIONS.map((option) => {
              const active = sort === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSortChange(option.value)}
                  className={`inline-flex min-h-[30px] cursor-pointer items-center justify-center gap-1.5 rounded-[calc(var(--r-sm)-2px)] border-0 px-[var(--s-2)] text-[length:var(--t-label)] transition-colors duration-150 max-lg:min-h-[44px] ${
                    active
                      ? "bg-bg font-medium text-ink shadow-[0_1px_2px_rgb(0_0_0/0.07)]"
                      : "bg-transparent font-normal text-support hover:text-ink"
                  }`}
                >
                  {option.value === "newest" ? (
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <circle cx="8" cy="8" r="5.5" />
                      <path d="M8 5v3.2l2 1.2" />
                    </svg>
                  ) : (
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M2.5 11.5 6.5 7.5 9.2 10.2 13.5 5.5" />
                      <path d="M10 5.5h3.5V9" />
                    </svg>
                  )}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* University & Department searchable comboboxes */}
        <div className="flex flex-col gap-[var(--s-2)] border-t border-[var(--line)] py-[var(--s-2)]">
          <SearchableFilterSelect
            id="filter-university"
            label="University"
            icon={
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M2 6.5 8 3l6 3.5-6 3.5-6-3.5Z" />
                <path d="M4.2 7.8V11c0 1.1 1.7 2 3.8 2s3.8-.9 3.8-2V7.8" />
              </svg>
            }
            options={universities}
            value={universityId}
            allLabel="All universities"
            searchPlaceholder="Search universities..."
            emptyText="No matching universities"
            onChange={onUniversityChange}
          />

          <SearchableFilterSelect
            id="filter-department"
            label="Department"
            icon={
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 3.5h4.2a1.8 1.8 0 0 1 1.8 1.8v7.7a1.5 1.5 0 0 0-1.5-1.5H3V3.5Z" />
                <path d="M13 3.5H8.8A1.8 1.8 0 0 0 7 5.3v7.7a1.5 1.5 0 0 1 1.5-1.5H13V3.5Z" />
              </svg>
            }
            options={departments}
            value={departmentId}
            allLabel="All departments"
            searchPlaceholder="Search departments..."
            emptyText="No matching departments"
            onChange={onDepartmentChange}
          />
        </div>

        {/* Sentiment */}
        <div className="flex flex-col gap-[var(--s-1)] border-t border-[var(--line)] py-[var(--s-2)]">
          <span
            id="filter-sentiment-label"
            className="inline-flex items-center gap-[var(--s-2)] text-[length:var(--t-label)] font-medium text-ink"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="flex-none text-support"
            >
              <circle cx="8" cy="8" r="5.5" />
              <path d="M5.8 9.8c.6.8 1.4 1.2 2.2 1.2s1.6-.4 2.2-1.2" />
              <circle cx="6.2" cy="6.6" r="0.6" fill="currentColor" stroke="none" />
              <circle cx="9.8" cy="6.6" r="0.6" fill="currentColor" stroke="none" />
            </svg>
            <span>Sentiment</span>
          </span>
          <div
            role="group"
            aria-labelledby="filter-sentiment-label"
            className="[display:grid] grid-cols-2 gap-[var(--s-1)] max-lg:gap-[var(--s-2)]"
          >
            {SENTIMENT_OPTIONS.map((option) => {
              const active = sentiment === option.value;
              const dotClass = active ? option.dotActive : option.dotIdle;
              return (
                <button
                  key={option.value || "all"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSentimentChange(option.value)}
                  className={`inline-flex min-h-[30px] cursor-pointer items-center justify-center gap-1.5 rounded-[var(--r-btn)] border px-[var(--s-2)] text-[length:var(--t-label)] transition-colors duration-150 max-lg:min-h-[44px] ${
                    active
                      ? "border-ink bg-ink font-medium text-bg"
                      : "border-[var(--line)] bg-bg font-normal text-support hover:border-[var(--line-strong)] hover:text-ink"
                  }`}
                >
                  {dotClass ? (
                    <span
                      className={`h-[7px] w-[7px] flex-none rounded-full ${dotClass}`}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Topic side flyout popover (sm+) / inline disclosure (< sm) */}
        <div
          ref={topicContainerRef}
          className="relative border-t border-[var(--line)] pt-[var(--s-2)]"
        >
          <div className="flex items-center gap-[var(--s-1)]">
            <button
              ref={topicToggleRef}
              type="button"
              id="filter-topic-toggle"
              aria-haspopup="true"
              aria-expanded={topicsOpen}
              aria-controls="filter-topic-panel"
              onClick={() => setTopicsOpen((prev) => !prev)}
              className={`flex min-h-[34px] min-w-0 flex-1 cursor-pointer items-center justify-between gap-[var(--s-2)] rounded-[var(--r-sm)] border-0 px-[var(--s-1)] py-[var(--s-1)] text-left transition-colors duration-150 hover:bg-surface max-lg:min-h-[44px] ${
                topicsOpen ? "bg-surface" : "bg-transparent"
              }`}
            >
              <span className="inline-flex flex-none items-center gap-[var(--s-2)] text-[length:var(--t-label)] font-medium text-ink">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="flex-none text-support"
                >
                  <path d="M2.5 8.2V3.5a1 1 0 0 1 1-1h4.7l5.3 5.3a1 1 0 0 1 0 1.4l-4.3 4.3a1 1 0 0 1-1.4 0L2.5 8.2Z" />
                  <circle cx="5.7" cy="5.7" r="0.8" fill="currentColor" stroke="none" />
                </svg>
                <span>Topic</span>
              </span>

              <span className="flex min-w-0 items-center gap-[var(--s-2)]">
                {selectedTag ? (
                  <span
                    className="max-w-[132px] truncate rounded-[var(--r-sm)] bg-ink px-2 py-0.5 text-[length:var(--t-label)] font-medium text-bg"
                    title={selectedTag.name}
                  >
                    {selectedTag.name}
                  </span>
                ) : (
                  <span className="text-[length:var(--t-label)] font-normal text-support">
                    All
                  </span>
                )}
                {/* Right chevron on desktop/tablet (side flyout cue) */}
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className={`flex-none text-support transition-transform duration-150 motion-reduce:transition-none max-sm:hidden ${
                    topicsOpen ? "translate-x-0.5 text-ink" : ""
                  }`}
                >
                  <path d="M6 4l4 4-4 4" />
                </svg>
                {/* Down chevron on mobile (inline disclosure cue) */}
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className={`hidden flex-none text-support transition-transform duration-150 motion-reduce:transition-none max-sm:block ${
                    topicsOpen ? "rotate-180" : ""
                  }`}
                >
                  <path d="M4 6l4 4 4-4" />
                </svg>
              </span>
            </button>

            {selectedTag ? (
              <button
                type="button"
                aria-label="Clear topic"
                onClick={() => onTagChange("")}
                className="inline-flex h-[30px] w-[28px] flex-none cursor-pointer items-center justify-center rounded-[var(--r-sm)] border-0 bg-transparent text-support transition-colors duration-150 hover:bg-surface hover:text-ink max-lg:h-[44px] max-lg:w-[36px]"
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            ) : null}
          </div>

          <div
            id="filter-topic-panel"
            hidden={!topicsOpen}
            className="mt-[var(--s-2)] rounded-[var(--r-md)] border border-[var(--line)] bg-bg p-[var(--s-1)] sm:absolute sm:bottom-0 sm:left-[calc(100%+var(--s-3))] sm:z-30 sm:mt-0 sm:max-h-[calc(100svh-var(--nav)-var(--s-6))] sm:w-[260px] sm:overflow-y-auto sm:shadow-[0_10px_28px_rgba(0,0,0,0.09)]"
          >
            <div role="group" aria-label="Topics" className="flex flex-col gap-0.5">
              <div className="mb-[var(--s-1)] border-b border-[var(--line)] pb-[var(--s-1)]">
                <button
                  type="button"
                  aria-pressed={tagId === ""}
                  onClick={() => {
                    onTagChange("");
                    setTopicsOpen(false);
                  }}
                  className={`flex min-h-[34px] w-full cursor-pointer items-center justify-between gap-[var(--s-2)] rounded-[var(--r-sm)] border-0 px-[var(--s-3)] py-[var(--s-1)] text-left text-[length:var(--t-label)] transition-colors duration-100 max-lg:min-h-[44px] ${
                    tagId === ""
                      ? "bg-surface font-medium text-ink"
                      : "bg-transparent font-normal text-support hover:bg-surface/70 hover:text-ink"
                  }`}
                >
                  <span>All topics</span>
                  {tagId === "" ? (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="flex-none text-mint-ink"
                    >
                      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                    </svg>
                  ) : null}
                </button>
              </div>

              {activeTags.map((tag) => {
                const active = tagId === tag.tagId;
                return (
                  <button
                    key={tag.tagId}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onTagChange(active ? "" : tag.tagId);
                      setTopicsOpen(false);
                    }}
                    className={`flex min-h-[34px] w-full cursor-pointer items-center justify-between gap-[var(--s-2)] rounded-[var(--r-sm)] border-0 px-[var(--s-3)] py-[var(--s-1)] text-left text-[length:var(--t-label)] leading-[1.3] transition-colors duration-100 max-lg:min-h-[44px] ${
                      active
                        ? "bg-surface font-medium text-ink"
                        : "bg-transparent font-normal text-support hover:bg-surface/70 hover:text-ink"
                    }`}
                  >
                    <span className="min-w-0 truncate">{tag.name}</span>
                    {active ? (
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className="flex-none text-mint-ink"
                      >
                        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                      </svg>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
