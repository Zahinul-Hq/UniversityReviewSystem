import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactElement,
} from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Navbar } from "../components/Navbar";
import {
  PostComposerDialog,
  type ComposerSentiment,
  type ComposerStatusMessage,
} from "../components/PostComposerDialog";
import {
  PostsFilterRail,
  type PostTagOption,
  type SentimentFilter,
  type SortOption,
} from "../components/PostsFilterRail";
import type { SearchableSelectOption } from "../components/SearchableFilterSelect";
import {
  deleteJson,
  getCurrentUser,
  getJson,
  getUniversityDepartments,
  logoutUser,
  postJson,
  redirectIfProfileIncomplete,
  type SessionUser,
  type UniversityDepartmentItem,
} from "../lib/api";
import { formatRelativeDate, getMonogram } from "../lib/format";
import { usePageSetup } from "../lib/tasteKit";

type PostItem = {
  postId: string;
  content: string;
  sentiment: "positive" | "neutral" | "negative" | string;
  createdAt: string;
  score: number;
  userVote: -1 | 0 | 1 | null;
  isAuthor: boolean;
  authorVerified: boolean;
  university: { name: string; shortName?: string };
  department: { name: string; abbreviation?: string };
  tags?: PostTagOption[];
};

type Pagination = {
  page: number;
  totalPages: number;
  total: number;
};

const PAGE_SIZE = 20;
const MAX_COMPOSER_TAGS = 3;

const REPORT_REASONS = [
  { value: "Inappropriate content", label: "Inappropriate or abusive content" },
  { value: "Spam or promotional", label: "Spam or commercial promotion" },
  {
    value: "Harassment or personal attack",
    label: "Harassment or personal attack",
  },
  {
    value: "Misinformation or false claims",
    label: "Misinformation or false claims",
  },
  { value: "Off-topic", label: "Off-topic review" },
];

const SENTIMENT_BADGE_STYLES: Record<string, string> = {
  positive: "bg-[#e6fcf5] text-[#0ca678]",
  neutral: "bg-surface text-muted",
  negative: "bg-[#fff5f5] text-[#fa5252]",
};

const MODAL_CONTROL_CLASS =
  "w-full rounded-[var(--r-sm)] border border-[var(--line)] bg-bg p-[var(--s-3)] font-[inherit] text-[length:var(--t-body)] text-ink transition-[border-color,box-shadow] duration-150 focus:border-ink focus:shadow-[0_0_0_2px_rgba(35,35,35,0.15)] focus:outline-none";

function capitalize(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

export function PostsPage(): ReactElement {
  usePageSetup("Chirpy: Student University Reviews");

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialUrlUniId = useRef(searchParams.get("universityId") || "");
  const initialUrlDeptId = useRef(searchParams.get("departmentId") || "");
  const initialUrlTagId = useRef(searchParams.get("tagId") || "");

  const [user, setUser] = useState<SessionUser | null>(null);
  const [departments, setDepartments] = useState<UniversityDepartmentItem[]>([]);
  const [activeTags, setActiveTags] = useState<PostTagOption[]>([]);
  const [optionsReady, setOptionsReady] = useState(false);

  const [universityId, setUniversityId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [sentiment, setSentiment] = useState<SentimentFilter>("");
  const [tagId, setTagId] = useState("");
  const [sort, setSort] = useState<SortOption>("newest");
  const [page, setPage] = useState(1);

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [feedError, setFeedError] = useState("");
  const [busyPostIds, setBusyPostIds] = useState<Record<string, boolean>>({});

  // Composer dialog state
  const composerDialogRef = useRef<HTMLDialogElement>(null);
  const composerFirstControlRef = useRef<HTMLInputElement>(null);
  const composerSignInLinkRef = useRef<HTMLAnchorElement>(null);
  const [composerSentiment, setComposerSentiment] =
    useState<ComposerSentiment>("positive");
  const [composerTags, setComposerTags] = useState<string[]>([]);
  const [composerContent, setComposerContent] = useState("");
  const [composerSubmitting, setComposerSubmitting] = useState(false);
  const [composerStatus, setComposerStatus] = useState<ComposerStatusMessage>({
    text: "",
    state: "",
  });

  // Report dialog state
  const reportDialogRef = useRef<HTMLDialogElement>(null);
  const [reportPostId, setReportPostId] = useState("");
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0].value);
  const [reportDescription, setReportDescription] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportStatus, setReportStatus] = useState<ComposerStatusMessage>({
    text: "",
    state: "",
  });

  const feedHeaderRef = useRef<HTMLDivElement>(null);
  const statusTimerRef = useRef<number | null>(null);
  const reportCloseTimerRef = useRef<number | null>(null);

  const universityOptions = useMemo<SearchableSelectOption[]>(() => {
    const map = new Map<string, SearchableSelectOption>();
    for (const item of departments) {
      if (!map.has(item.universityId)) {
        map.set(item.universityId, {
          value: item.universityId,
          label: item.universityName,
          secondary: item.universityShortName || undefined,
        });
      }
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [departments]);

  const departmentOptions = useMemo<SearchableSelectOption[]>(() => {
    const scoped = universityId
      ? departments.filter((item) => item.universityId === universityId)
      : departments;
    const map = new Map<string, SearchableSelectOption>();
    for (const item of scoped) {
      if (!map.has(item.departmentId)) {
        map.set(item.departmentId, {
          value: item.departmentId,
          label: item.departmentName,
          secondary: item.departmentAbbreviation || undefined,
        });
      }
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [departments, universityId]);

  const affiliationText = useMemo(() => {
    if (!user?.universityDepartmentId) return "Loading profile...";
    const match = departments.find(
      (item) => item.universityDepartmentId === user.universityDepartmentId,
    );
    return match
      ? `${match.universityName} • ${match.departmentName}`
      : "Loading profile...";
  }, [departments, user]);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
      if (reportCloseTimerRef.current) {
        window.clearTimeout(reportCloseTimerRef.current);
      }
    };
  }, []);

  // Load session + filter options once on mount; default to signed-in user's university & department
  useEffect(() => {
    let cancelled = false;

    async function init() {
      let currentUser: SessionUser | null = null;
      try {
        const current = await getCurrentUser();
        if (cancelled) return;
        if (redirectIfProfileIncomplete(current)) return;
        currentUser = current;
        setUser(current);
      } catch {
        if (!cancelled) setUser(null);
      }

      try {
        const [deptItems, tagsRes] = await Promise.all([
          getUniversityDepartments(),
          getJson<{ tags?: PostTagOption[] }>("/api/posts/tags"),
        ]);
        if (cancelled) return;

        setDepartments(deptItems);
        const loadedTags = Array.isArray(tagsRes.tags) ? tagsRes.tags : [];
        setActiveTags(loadedTags);

        const hasUrlUni =
          Boolean(initialUrlUniId.current) &&
          deptItems.some((item) => item.universityId === initialUrlUniId.current);
        const hasUrlDept =
          Boolean(initialUrlDeptId.current) &&
          deptItems.some((item) => item.departmentId === initialUrlDeptId.current);

        if (hasUrlUni) {
          setUniversityId(initialUrlUniId.current);
          if (
            hasUrlDept &&
            deptItems.some(
              (item) =>
                item.universityId === initialUrlUniId.current &&
                item.departmentId === initialUrlDeptId.current,
            )
          ) {
            setDepartmentId(initialUrlDeptId.current);
          }
        } else if (hasUrlDept) {
          setDepartmentId(initialUrlDeptId.current);
        } else if (currentUser?.universityDepartmentId) {
          const userAffiliation = deptItems.find(
            (item) =>
              item.universityDepartmentId === currentUser.universityDepartmentId,
          );
          if (userAffiliation) {
            setUniversityId(userAffiliation.universityId);
            setDepartmentId(userAffiliation.departmentId);
          }
        }

        if (
          initialUrlTagId.current &&
          loadedTags.some((item) => item.tagId === initialUrlTagId.current)
        ) {
          setTagId(initialUrlTagId.current);
        }
      } catch {
        // Keep defaults if filter catalog fails to load
      } finally {
        if (!cancelled) setOptionsReady(true);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadFeed = useCallback(async () => {
    setLoadingFeed(true);
    setFeedError("");

    const params = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
    });
    if (universityId) params.set("universityId", universityId);
    if (departmentId) params.set("departmentId", departmentId);
    if (sentiment) params.set("sentiment", sentiment);
    if (tagId) params.set("tagId", tagId);
    if (sort) params.set("sort", sort);

    try {
      const data = await getJson<{
        posts?: PostItem[];
        pagination?: Pagination;
      }>(`/api/posts?${params.toString()}`);
      setPosts(Array.isArray(data.posts) ? data.posts : []);
      setPagination(
        data.pagination ?? { page: 1, totalPages: 1, total: 0 },
      );
    } catch (error) {
      setFeedError(
        error instanceof Error ? error.message : "Could not load reviews.",
      );
      setPosts([]);
    } finally {
      setLoadingFeed(false);
    }
  }, [departmentId, page, sentiment, sort, tagId, universityId]);

  useEffect(() => {
    if (!optionsReady) return;
    void loadFeed();
  }, [loadFeed, optionsReady]);

  const activeFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (universityId) {
      const uni = universityOptions.find((item) => item.value === universityId);
      parts.push(uni?.secondary || uni?.label || universityId);
    }
    if (departmentId) {
      const dept = departmentOptions.find((item) => item.value === departmentId);
      parts.push(dept?.secondary || dept?.label || departmentId);
    }
    if (sentiment) {
      parts.push(capitalize(sentiment));
    }
    if (tagId) {
      const tag = activeTags.find((item) => item.tagId === tagId);
      parts.push(tag?.name ?? tagId);
    }
    const sortLabel = sort === "top" ? "Top voted" : "Newest";
    const filterText = parts.length ? parts.join(" · ") : "All reviews";
    return `${filterText} · ${sortLabel}`;
  }, [
    activeTags,
    departmentId,
    departmentOptions,
    sentiment,
    sort,
    tagId,
    universityId,
    universityOptions,
  ]);

  function openComposerModal(): void {
    composerDialogRef.current?.showModal();
    if (user) {
      composerFirstControlRef.current?.focus();
    } else {
      composerSignInLinkRef.current?.focus();
    }
  }

  function closeComposerModal(): void {
    composerDialogRef.current?.close();
  }

  function handleUniversityChange(nextUniversityId: string): void {
    setUniversityId(nextUniversityId);
    if (nextUniversityId && nextUniversityId !== universityId) {
      setDepartmentId("");
    }
    setPage(1);
  }

  function handleResetFilters(): void {
    setUniversityId("");
    setDepartmentId("");
    setSentiment("");
    setTagId("");
    setSort("newest");
    setPage(1);
  }

  function handleToggleComposerTag(tId: string): void {
    setComposerTags((prev) => {
      if (prev.includes(tId)) {
        return prev.filter((item) => item !== tId);
      }
      if (prev.length >= MAX_COMPOSER_TAGS) {
        return prev;
      }
      return [...prev, tId];
    });
  }

  async function handleComposerSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = composerContent.trim();

    if (trimmed.length < 10) {
      setComposerStatus({
        text: "Review must be at least 10 characters long.",
        state: "error",
      });
      return;
    }

    setComposerSubmitting(true);
    setComposerStatus({ text: "Publishing your review.", state: "" });

    try {
      await postJson("/api/posts", {
        content: trimmed,
        sentiment: composerSentiment,
        tagIds: composerTags,
      });

      setComposerStatus({
        text: "Review published successfully!",
        state: "success",
      });
      setComposerSentiment("positive");
      setComposerTags([]);
      setComposerContent("");

      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current);
      statusTimerRef.current = window.setTimeout(() => {
        setComposerStatus({ text: "", state: "" });
      }, 4000);

      if (page === 1) {
        await loadFeed();
      } else {
        setPage(1);
      }
    } catch (error) {
      setComposerStatus({
        text:
          error instanceof Error
            ? error.message
            : "Could not publish your review.",
        state: "error",
      });
    } finally {
      setComposerSubmitting(false);
    }
  }

  async function handleVote(post: PostItem, direction: 1 | -1) {
    if (!user) {
      navigate("/");
      return;
    }

    const nextVote = post.userVote === direction ? 0 : direction;
    setBusyPostIds((prev) => ({ ...prev, [post.postId]: true }));

    try {
      const summary = await postJson<{
        score: number;
        userVote: -1 | 0 | 1;
      }>(`/api/posts/${encodeURIComponent(post.postId)}/vote`, {
        voteType: nextVote,
      });

      setPosts((prev) =>
        prev.map((item) =>
          item.postId === post.postId
            ? { ...item, score: summary.score, userVote: summary.userVote }
            : item,
        ),
      );
    } catch (error) {
      setFeedError(
        error instanceof Error ? error.message : "Could not submit vote.",
      );
    } finally {
      setBusyPostIds((prev) => ({ ...prev, [post.postId]: false }));
    }
  }

  async function handleDeletePost(postId: string) {
    if (
      !window.confirm(
        "Are you sure you want to permanently delete your review?",
      )
    ) {
      return;
    }

    setBusyPostIds((prev) => ({ ...prev, [postId]: true }));
    try {
      await deleteJson(`/api/posts/${encodeURIComponent(postId)}`);
      setPosts((prev) => prev.filter((item) => item.postId !== postId));
      await loadFeed();
    } catch (error) {
      setFeedError(
        error instanceof Error ? error.message : "Could not delete review.",
      );
      setBusyPostIds((prev) => ({ ...prev, [postId]: false }));
    }
  }

  function openReportModal(postId: string): void {
    if (!user) {
      navigate("/");
      return;
    }
    setReportPostId(postId);
    setReportReason(REPORT_REASONS[0].value);
    setReportDescription("");
    setReportStatus({ text: "", state: "" });
    reportDialogRef.current?.showModal();
  }

  async function handleReportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reportPostId) return;

    setReportSubmitting(true);
    setReportStatus({ text: "Submitting report...", state: "" });

    try {
      const res = await postJson<{ message?: string }>(
        `/api/posts/${encodeURIComponent(reportPostId)}/report`,
        {
          reason: reportReason,
          description: reportDescription.trim() || undefined,
        },
      );
      setReportStatus({
        text: res.message || "Report submitted.",
        state: "success",
      });

      if (reportCloseTimerRef.current) {
        window.clearTimeout(reportCloseTimerRef.current);
      }
      reportCloseTimerRef.current = window.setTimeout(() => {
        reportDialogRef.current?.close();
      }, 1500);
    } catch (error) {
      setReportStatus({
        text:
          error instanceof Error ? error.message : "Could not submit report.",
        state: "error",
      });
    } finally {
      setReportSubmitting(false);
    }
  }

  function handlePageChange(nextPage: number): void {
    setPage(nextPage);
    if (feedHeaderRef.current && feedHeaderRef.current.offsetParent !== null) {
      feedHeaderRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function handleLogout(): Promise<void> {
    await logoutUser();
    setUser(null);
    await loadFeed();
  }

  return (
    <>
      <Navbar
        skipHref="#posts-main"
        active="posts"
        user={user}
        showSessionActions
        onLogout={handleLogout}
      />

      <main id="posts-main" className="pt-[var(--nav)]">
        <section
          className="page-section page-section--full"
          data-enter=""
          aria-labelledby="feed-count-heading"
        >
          <div className="wrap">
            <h1 id="feed-count-heading" className="sr-only">
              Student reviews
            </h1>
            <div className="pt-[var(--s-5)] pb-[var(--s-9)] max-sm:pt-[var(--s-4)] max-sm:pb-[calc(var(--s-9)+var(--s-6))]">
              {/* Responsive 3-Column Desktop / 2-Column Tablet / 1-Column Mobile Workspace */}
              <div className="w-full items-start [display:grid] grid-cols-1 gap-[var(--s-4)] sm:grid-cols-[256px_minmax(0,1fr)] sm:gap-[var(--s-5)] lg:grid-cols-[248px_minmax(0,1fr)_120px] xl:grid-cols-[280px_minmax(0,1fr)_224px] xl:gap-[var(--s-6)]">
                <PostsFilterRail
                  universities={universityOptions}
                  departments={departmentOptions}
                  activeTags={activeTags}
                  universityId={universityId}
                  departmentId={departmentId}
                  sentiment={sentiment}
                  tagId={tagId}
                  sort={sort}
                  onUniversityChange={handleUniversityChange}
                  onDepartmentChange={(nextDepartmentId) => {
                    setDepartmentId(nextDepartmentId);
                    setPage(1);
                  }}
                  onSentimentChange={(nextSentiment) => {
                    setSentiment(nextSentiment);
                    setPage(1);
                  }}
                  onTagChange={(nextTagId) => {
                    setTagId(nextTagId);
                    setPage(1);
                  }}
                  onSortChange={(nextSort) => {
                    setSort(nextSort);
                    setPage(1);
                  }}
                  onReset={handleResetFilters}
                />

                {/* Center Timeline Feed */}
                <div className="flex min-w-0 flex-col gap-[var(--s-4)]">
                  {/* Desktop/Tablet Feed Toolbar (hidden on mobile where Filters bar + bottom-right FAB take over) */}
                  <div
                    ref={feedHeaderRef}
                    id="feed-header"
                    className="flex scroll-mt-[calc(var(--nav)+var(--s-4))] items-center justify-between gap-[var(--s-3)] border-b border-[var(--line)] pb-[var(--s-3)] max-sm:hidden"
                  >
                    <span
                      className="min-w-0 truncate text-[length:var(--t-label)] text-support"
                      id="feed-active-filter-text"
                      aria-live="polite"
                    >
                      {activeFilterSummary}
                    </span>

                    <button
                      className="btn btn--primary btn--sm flex-none max-lg:h-[44px]"
                      id="open-composer"
                      type="button"
                      aria-haspopup="dialog"
                      aria-controls="composer-dialog"
                      onClick={openComposerModal}
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.65"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M9.5 3.5 12.5 6.5 5 14H2v-3l7.5-7.5Z" />
                        <path d="M8.5 4.5 11.5 7.5" />
                      </svg>
                      <span>Write a review</span>
                    </button>
                  </div>

                  {/* Feed Status / Error Alert */}
                  {feedError ? (
                    <div
                      className="flex items-center gap-[var(--s-2)] rounded-[var(--r-md)] border border-[color-mix(in_oklab,#a22d25_28%,transparent)] bg-bg px-[var(--s-4)] py-[var(--s-3)] text-[length:var(--t-small)] text-danger"
                      id="feed-status"
                      role="status"
                      aria-live="polite"
                      data-state="error"
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className="flex-none"
                      >
                        <circle cx="8" cy="8" r="6" />
                        <path d="M8 5v3.5M8 11h.01" />
                      </svg>
                      <span>{feedError}</span>
                    </div>
                  ) : (
                    <div
                      id="feed-status"
                      role="status"
                      aria-live="polite"
                      className="min-h-0"
                    />
                  )}

                  {/* Posts List */}
                  <div
                    className="flex flex-col gap-[var(--s-3)]"
                    id="posts-list"
                    role="feed"
                    aria-labelledby="feed-count-heading"
                    aria-busy={loadingFeed}
                  >
                    {loadingFeed ? (
                      <>
                        <div className="shimmer-card min-h-[140px] rounded-[var(--r-md)] border border-[var(--line)]" />
                        <div className="shimmer-card min-h-[140px] rounded-[var(--r-md)] border border-[var(--line)]" />
                        <div className="shimmer-card min-h-[140px] rounded-[var(--r-md)] border border-[var(--line)]" />
                      </>
                    ) : !feedError && posts.length === 0 ? (
                      <div className="flex flex-col items-center gap-[var(--s-2)] rounded-[var(--r-md)] border border-dashed border-[var(--line)] px-[var(--s-4)] py-[var(--s-8)] text-center text-support">
                        <svg
                          width="22"
                          height="22"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="text-support"
                        >
                          <circle cx="11" cy="11" r="7" />
                          <path d="m20 20-3.5-3.5" />
                        </svg>
                        <h2 className="font-display text-[18px] font-medium text-ink">
                          No reviews found
                        </h2>
                        <p className="max-w-[38ch] text-[length:var(--t-small)] leading-[1.5]">
                          No reviews match these filters. Try changing or
                          clearing the filters.
                        </p>
                      </div>
                    ) : (
                      posts.map((post) => {
                        const monogram = getMonogram(
                          post.university.shortName || post.university.name,
                        );
                        const sentimentBadge =
                          SENTIMENT_BADGE_STYLES[post.sentiment] ||
                          SENTIMENT_BADGE_STYLES.neutral;
                        const isBusy = Boolean(busyPostIds[post.postId]);

                        return (
                          <article
                            key={post.postId}
                            id={`post-${post.postId}`}
                            className="flex items-start gap-[var(--s-4)] rounded-[var(--r-md)] border border-[var(--line)] bg-bg px-[var(--s-5)] py-[var(--s-4)] shadow-[0_1px_3px_rgba(0,0,0,0.02)] transition-[border-color,box-shadow] duration-150 hover:border-[var(--line-strong)] hover:shadow-[0_4px_14px_rgba(0,0,0,0.04)] max-sm:gap-[var(--s-3)] max-sm:px-[var(--s-4)] max-sm:py-[var(--s-3)]"
                          >
                            <div
                              className="mt-0.5 flex h-[42px] w-[42px] flex-none select-none items-center justify-center rounded-full border border-[var(--line)] bg-surface text-[13px] font-bold tracking-[-0.02em] text-ink max-sm:h-9 max-sm:w-9 max-sm:text-[12px]"
                              aria-hidden="true"
                            >
                              <span>{monogram}</span>
                            </div>

                            <div className="flex min-w-0 flex-1 flex-col gap-[var(--s-2)]">
                              <header className="flex flex-wrap items-center justify-between gap-[var(--s-2)]">
                                <div className="inline-flex flex-wrap items-center gap-1.5 text-[14px] leading-[1.3] max-sm:text-[13px]">
                                  <span className="font-bold tracking-[-0.01em] text-ink">
                                    {post.university.name}
                                  </span>
                                  <span className="text-[13px] text-muted">
                                    @
                                    {post.department.abbreviation ||
                                      post.department.name}
                                  </span>
                                  <span
                                    className="font-bold text-muted"
                                    aria-hidden="true"
                                  >
                                    ·
                                  </span>
                                  <time
                                    className="text-[13px] text-muted"
                                    dateTime={post.createdAt}
                                  >
                                    {formatRelativeDate(post.createdAt)}
                                  </time>
                                </div>

                                <div className="flex items-center gap-[var(--s-1)]">
                                  {post.authorVerified ? (
                                    <span
                                      className="inline-flex items-center rounded-[var(--r-sm)] bg-accent px-[7px] py-[2px] text-[11px] font-semibold tracking-[0.02em] text-[#0b3d20]"
                                      title="Author university affiliation verified"
                                    >
                                      ✓ Verified Student
                                    </span>
                                  ) : null}
                                  <span
                                    className={`inline-flex items-center rounded-[var(--r-sm)] px-[7px] py-[2px] text-[11px] font-semibold tracking-[0.02em] ${sentimentBadge}`}
                                  >
                                    {capitalize(post.sentiment)}
                                  </span>
                                </div>
                              </header>

                              <div className="whitespace-pre-line break-words text-[15px] leading-[1.58] text-ink max-sm:text-[14px]">
                                {post.content}
                              </div>

                              {post.tags && post.tags.length > 0 ? (
                                <div className="mt-0.5 flex flex-wrap gap-1.5">
                                  {post.tags.map((tag) => (
                                    <span
                                      key={tag.tagId}
                                      className="inline-flex items-center rounded-[var(--r-btn)] bg-surface px-2 py-[2px] text-[12px] font-medium text-muted transition-colors hover:bg-[#ebebeb] hover:text-ink"
                                    >
                                      #{tag.name}
                                    </span>
                                  ))}
                                </div>
                              ) : null}

                              <footer className="mt-[var(--s-1)] flex items-center justify-between border-t border-black/6 pt-[var(--s-2)]">
                                <div
                                  className="inline-flex items-center gap-0.5 rounded-[var(--r-btn)] bg-surface px-1 py-0.5"
                                  title="Votes directly factor into this university's category score"
                                >
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    aria-label="Upvote this review"
                                    aria-pressed={post.userVote === 1}
                                    onClick={() => {
                                      void handleVote(post, 1);
                                    }}
                                    className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 transition-[transform,background-color,color] duration-150 hover:scale-[1.08] active:scale-[0.92] ${
                                      post.userVote === 1
                                        ? "bg-[rgba(43,138,62,0.16)] text-[#2b8a3e]"
                                        : "bg-transparent text-muted hover:bg-[rgba(43,138,62,0.12)] hover:text-[#2b8a3e]"
                                    }`}
                                  >
                                    <svg
                                      width="16"
                                      height="16"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2.5"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      aria-hidden="true"
                                    >
                                      <polyline points="18 15 12 9 6 15" />
                                    </svg>
                                  </button>
                                  <span
                                    className="min-w-[28px] text-center text-[13px] font-bold tabular-nums text-ink"
                                    id={`score-${post.postId}`}
                                  >
                                    {post.score}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    aria-label="Downvote this review"
                                    aria-pressed={post.userVote === -1}
                                    onClick={() => {
                                      void handleVote(post, -1);
                                    }}
                                    className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 transition-[transform,background-color,color] duration-150 hover:scale-[1.08] active:scale-[0.92] ${
                                      post.userVote === -1
                                        ? "bg-[rgba(201,42,42,0.16)] text-[#c92a2a]"
                                        : "bg-transparent text-muted hover:bg-[rgba(201,42,42,0.12)] hover:text-[#c92a2a]"
                                    }`}
                                  >
                                    <svg
                                      width="16"
                                      height="16"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2.5"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      aria-hidden="true"
                                    >
                                      <polyline points="6 9 12 15 18 9" />
                                    </svg>
                                  </button>
                                </div>

                                <div className="flex items-center gap-[var(--s-1)] max-sm:gap-0">
                                  <button
                                    type="button"
                                    aria-label="Report review"
                                    onClick={() => openReportModal(post.postId)}
                                    className="inline-flex min-h-[36px] cursor-pointer items-center gap-[5px] rounded-[var(--r-btn)] border-0 bg-transparent px-[var(--s-3)] text-[12px] font-medium text-muted transition-[background-color,color,transform] duration-150 hover:scale-[1.02] hover:bg-surface hover:text-ink active:scale-[0.96]"
                                  >
                                    <svg
                                      width="14"
                                      height="14"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      aria-hidden="true"
                                    >
                                      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                                      <line x1="4" y1="22" x2="4" y2="15" />
                                    </svg>
                                    <span>Report</span>
                                  </button>

                                  {post.isAuthor ? (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => {
                                        void handleDeletePost(post.postId);
                                      }}
                                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-[5px] rounded-[var(--r-btn)] border-0 bg-transparent px-[var(--s-3)] text-[12px] font-medium text-muted transition-[background-color,color,transform] duration-150 hover:scale-[1.02] hover:bg-[rgba(201,42,42,0.08)] hover:text-[#c92a2a] active:scale-[0.96]"
                                    >
                                      Delete
                                    </button>
                                  ) : null}
                                </div>
                              </footer>
                            </div>
                          </article>
                        );
                      })
                    )}
                  </div>

                  {/* Pagination */}
                  {!loadingFeed && pagination.totalPages > 1 ? (
                    <nav
                      className="flex items-center justify-between border-t border-[var(--line)] pt-[var(--s-4)]"
                      id="pagination-bar"
                      aria-label="Review pagination"
                    >
                      <button
                        className="btn btn--secondary btn--sm px-[var(--s-3)] text-[length:var(--t-label)] max-lg:h-[44px]"
                        id="prev-page-btn"
                        type="button"
                        disabled={pagination.page <= 1}
                        onClick={() => handlePageChange(page - 1)}
                      >
                        Previous
                      </button>
                      <span
                        className="text-[length:var(--t-label)] text-support"
                        id="pagination-info"
                      >
                        Page {pagination.page} of {pagination.totalPages}
                      </span>
                      <button
                        className="btn btn--secondary btn--sm px-[var(--s-3)] text-[length:var(--t-label)] max-lg:h-[44px]"
                        id="next-page-btn"
                        type="button"
                        disabled={pagination.page >= pagination.totalPages}
                        onClick={() => handlePageChange(page + 1)}
                      >
                        Next
                      </button>
                    </nav>
                  ) : null}
                </div>

                {/* Right Reserved Spacer Column (desktop >= 1024px) */}
                <aside
                  className="hidden min-w-0 lg:sticky lg:top-[calc(var(--nav)+var(--s-4))] lg:block"
                  aria-label="Future content"
                  aria-hidden="true"
                >
                  <div className="min-h-px" />
                </aside>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Mobile Bottom-Right Floating Compose Pill (< 640px) */}
      <button
        id="mobile-open-composer"
        type="button"
        aria-haspopup="dialog"
        aria-controls="composer-dialog"
        onClick={openComposerModal}
        className="fixed right-[var(--s-4)] bottom-[calc(var(--s-5)+env(safe-area-inset-bottom))] z-[9] hidden min-h-[48px] cursor-pointer items-center justify-center gap-[var(--s-2)] rounded-full border-0 bg-ink px-[var(--s-5)] text-[length:var(--t-small)] font-semibold tracking-[-0.01em] text-bg shadow-[0_6px_20px_rgba(0,0,0,0.22)] transition-[background-color,transform] duration-150 hover:bg-[#333333] active:scale-[0.985] motion-reduce:transition-none max-sm:inline-flex"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M8 3v10M3 8h10" />
        </svg>
        <span>Write review</span>
      </button>

      <PostComposerDialog
        dialogRef={composerDialogRef}
        firstControlRef={composerFirstControlRef}
        signInLinkRef={composerSignInLinkRef}
        user={user}
        affiliationText={affiliationText}
        activeTags={activeTags}
        maxTags={MAX_COMPOSER_TAGS}
        sentiment={composerSentiment}
        selectedTags={composerTags}
        content={composerContent}
        submitting={composerSubmitting}
        status={composerStatus}
        onSentimentChange={setComposerSentiment}
        onToggleTag={handleToggleComposerTag}
        onContentChange={setComposerContent}
        onSubmit={handleComposerSubmit}
        onClose={closeComposerModal}
      />

      {/* Report Dialog */}
      <dialog
        ref={reportDialogRef}
        className="chirpy-dialog w-[90vw] max-w-[480px] border-0 bg-transparent p-0"
        id="report-dialog"
        aria-labelledby="report-dialog-title"
      >
        <div className="flex flex-col gap-[var(--s-4)] rounded-[var(--r-lg)] border border-[var(--line)] bg-bg p-[var(--s-5)] shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
          <div className="flex items-center justify-between">
            <h2
              id="report-dialog-title"
              className="text-[length:var(--t-h3)] font-semibold text-ink"
            >
              Report review
            </h2>
            <button
              className="min-h-[44px] min-w-[44px] cursor-pointer border-0 bg-transparent p-[var(--s-2)] text-[18px] text-muted hover:text-ink"
              id="report-dialog-close"
              type="button"
              aria-label="Close dialog"
              onClick={() => reportDialogRef.current?.close()}
            >
              ✕
            </button>
          </div>
          <form
            className="flex flex-col gap-[var(--s-4)]"
            id="report-form"
            noValidate
            onSubmit={(event) => {
              void handleReportSubmit(event);
            }}
          >
            <div className="flex flex-col gap-[var(--s-2)]">
              <label
                htmlFor="report-reason"
                className="text-[length:var(--t-small)] font-semibold text-ink"
              >
                Reason
              </label>
              <select
                id="report-reason"
                name="reason"
                required
                className={`${MODAL_CONTROL_CLASS} min-h-[44px]`}
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value)}
              >
                {REPORT_REASONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-[var(--s-2)]">
              <label
                htmlFor="report-description"
                className="text-[length:var(--t-small)] font-semibold text-ink"
              >
                Details (optional)
              </label>
              <textarea
                id="report-description"
                name="description"
                rows={3}
                maxLength={500}
                placeholder="Provide extra context if helpful..."
                className={`${MODAL_CONTROL_CLASS} min-h-[100px] resize-y leading-[1.5]`}
                value={reportDescription}
                onChange={(event) => setReportDescription(event.target.value)}
              />
            </div>

            <div className="mt-[var(--s-2)] flex justify-end gap-[var(--s-3)]">
              <button
                className="btn btn--secondary"
                id="report-cancel-btn"
                type="button"
                onClick={() => reportDialogRef.current?.close()}
              >
                Cancel
              </button>
              <button
                className="btn btn--primary"
                id="report-submit-btn"
                type="submit"
                disabled={reportSubmitting}
              >
                Submit Report
              </button>
            </div>
            <p
              className="chirpy-status text-[length:var(--t-small)]"
              id="report-status"
              role="status"
              aria-live="polite"
              data-state={reportStatus.state || undefined}
            >
              {reportStatus.text}
            </p>
          </form>
        </div>
      </dialog>
    </>
  );
}
