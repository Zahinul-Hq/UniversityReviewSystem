import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Navbar } from "../components/Navbar";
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

type PostTag = {
  tagId: string;
  name: string;
};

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
  tags?: PostTag[];
};

type Pagination = {
  page: number;
  totalPages: number;
  total: number;
};

type ScoreBanner = {
  overallRating: number;
  totalReviewCount: number;
  totalPostCount: number;
};

type StatusMessage = {
  text: string;
  state: "" | "error" | "success";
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

const FILTER_CONTROL_CLASS =
  "w-full min-h-[44px] rounded-[var(--r-sm)] border border-[var(--line)] bg-bg p-[var(--s-3)] font-[inherit] text-[length:var(--t-body)] text-ink transition-[border-color,box-shadow] duration-150 focus:border-ink focus:shadow-[0_0_0_2px_rgba(35,35,35,0.15)] focus:outline-none max-lg:min-h-[40px] max-lg:px-[var(--s-3)] max-lg:py-[var(--s-2)] max-lg:text-[length:var(--t-small)] max-sm:px-[var(--s-2)]";

const MODAL_CONTROL_CLASS =
  "w-full rounded-[var(--r-sm)] border border-[var(--line)] bg-bg p-[var(--s-3)] font-[inherit] text-[length:var(--t-body)] text-ink transition-[border-color,box-shadow] duration-150 focus:border-ink focus:shadow-[0_0_0_2px_rgba(35,35,35,0.15)] focus:outline-none";

function capitalize(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

export function PostsPage() {
  usePageSetup("Chirpy: Student University Reviews");

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialUrlUniId = useRef(searchParams.get("universityId") || "");
  const initialUrlTagId = useRef(searchParams.get("tagId") || "");

  const [user, setUser] = useState<SessionUser | null>(null);
  const [departments, setDepartments] = useState<UniversityDepartmentItem[]>([]);
  const [activeTags, setActiveTags] = useState<PostTag[]>([]);
  const [optionsReady, setOptionsReady] = useState(false);

  const [universityId, setUniversityId] = useState("");
  const [sentiment, setSentiment] = useState("");
  const [tagId, setTagId] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [feedError, setFeedError] = useState("");
  const [scoreBanner, setScoreBanner] = useState<ScoreBanner | null>(null);
  const [busyPostIds, setBusyPostIds] = useState<Record<string, boolean>>({});

  // Composer dialog state
  const composerDialogRef = useRef<HTMLDialogElement>(null);
  const composerFirstControlRef = useRef<HTMLSelectElement>(null);
  const composerSignInLinkRef = useRef<HTMLAnchorElement>(null);
  const [composerSentiment, setComposerSentiment] = useState("positive");
  const [composerTags, setComposerTags] = useState<string[]>([]);
  const [composerContent, setComposerContent] = useState("");
  const [composerSubmitting, setComposerSubmitting] = useState(false);
  const [composerStatus, setComposerStatus] = useState<StatusMessage>({
    text: "",
    state: "",
  });

  // Report dialog state
  const reportDialogRef = useRef<HTMLDialogElement>(null);
  const [reportPostId, setReportPostId] = useState("");
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0].value);
  const [reportDescription, setReportDescription] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportStatus, setReportStatus] = useState<StatusMessage>({
    text: "",
    state: "",
  });

  const feedHeaderRef = useRef<HTMLDivElement>(null);
  const statusTimerRef = useRef<number | null>(null);
  const reportCloseTimerRef = useRef<number | null>(null);

  const universities = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of departments) {
      if (!map.has(item.universityId)) {
        map.set(item.universityId, item.universityName);
      }
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [departments]);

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

  // Load session + filter options once on mount
  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const current = await getCurrentUser();
        if (cancelled) return;
        if (redirectIfProfileIncomplete(current)) return;
        setUser(current);
      } catch {
        if (!cancelled) setUser(null);
      }

      try {
        const [deptItems, tagsRes] = await Promise.all([
          getUniversityDepartments(),
          getJson<{ tags?: PostTag[] }>("/api/posts/tags"),
        ]);
        if (cancelled) return;

        setDepartments(deptItems);
        const loadedTags = Array.isArray(tagsRes.tags) ? tagsRes.tags : [];
        setActiveTags(loadedTags);

        if (
          initialUrlUniId.current &&
          deptItems.some((item) => item.universityId === initialUrlUniId.current)
        ) {
          setUniversityId(initialUrlUniId.current);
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
  }, [page, sentiment, sort, tagId, universityId]);

  useEffect(() => {
    if (!optionsReady) return;
    void loadFeed();
  }, [loadFeed, optionsReady]);

  // Load university score banner whenever university filter changes
  useEffect(() => {
    if (!optionsReady || !universityId) {
      setScoreBanner(null);
      return;
    }

    let cancelled = false;
    void getJson<Partial<ScoreBanner>>(
      `/api/scores/universities/${encodeURIComponent(universityId)}`,
    )
      .then((data) => {
        if (cancelled) return;
        if (typeof data.overallRating === "number") {
          setScoreBanner({
            overallRating: data.overallRating,
            totalReviewCount: data.totalReviewCount ?? 0,
            totalPostCount: data.totalPostCount ?? 0,
          });
        } else {
          setScoreBanner(null);
        }
      })
      .catch(() => {
        if (!cancelled) setScoreBanner(null);
      });

    return () => {
      cancelled = true;
    };
  }, [optionsReady, universityId]);

  const activeFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (universityId) {
      const uni = universities.find((item) => item.id === universityId);
      parts.push(`University: ${uni?.name ?? universityId}`);
    }
    if (sentiment) {
      parts.push(`Sentiment: ${capitalize(sentiment)}`);
    }
    if (tagId) {
      const tag = activeTags.find((item) => item.tagId === tagId);
      parts.push(`Topic: ${tag?.name ?? tagId}`);
    }
    const sortLabel = sort === "top" ? "highest voted" : "newest first";
    const filterText = parts.length
      ? `Filtered by ${parts.join(" · ")}`
      : "All reviews";
    return `${filterText} · ${sortLabel}`;
  }, [activeTags, sentiment, sort, tagId, universities, universityId]);

  const selectedUniversityName = useMemo(() => {
    return (
      universities.find((item) => item.id === universityId)?.name ||
      "this university"
    );
  }, [universities, universityId]);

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

  function handleResetFilters(): void {
    setUniversityId("");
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
    feedHeaderRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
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

      <main
        id="posts-main"
        className="pt-[calc(var(--nav)+var(--s-6))] pb-[var(--s-9)] max-sm:pt-[calc(var(--nav)+var(--s-4))]"
      >
        <section
          className="page-section border-b border-[var(--line)]"
          data-enter=""
          aria-labelledby="posts-hero-title"
        >
          <div className="wrap">
            <div className="flex flex-row items-end justify-between gap-[var(--s-6)] pt-[var(--s-5)] pb-[var(--s-6)] max-sm:flex-col max-sm:items-start max-sm:gap-[var(--s-4)]">
              <div className="max-w-[64ch]">
                <p className="mb-[var(--s-2)] inline-block text-[length:var(--t-label)] font-medium text-muted">
                  Chirpy reviews
                </p>
                <h1
                  id="posts-hero-title"
                  className="mb-[var(--s-3)] text-[clamp(30px,3vw,40px)] font-medium leading-[1.15] tracking-[-0.035em] text-ink"
                >
                  Student reviews, organized by university
                </h1>
                <p className="max-w-[56ch] text-[length:var(--t-lead)] leading-[1.55] text-muted">
                  Browse anonymous experiences about academics, teaching, campus
                  life, and more.
                </p>
              </div>
              <button
                className="btn btn--primary flex-none max-sm:w-full"
                id="open-composer"
                type="button"
                aria-haspopup="dialog"
                aria-controls="composer-dialog"
                onClick={openComposerModal}
              >
                Write a review
              </button>
            </div>
          </div>
        </section>

        <section className="page-section" aria-label="Browse reviews">
          <div className="wrap">
            <div className="pt-[var(--s-6)] pb-[var(--s-9)]">
              <div className="w-full items-start gap-[var(--s-6)] [display:grid] grid-cols-[280px_minmax(0,1fr)_240px] max-lg:grid-cols-[minmax(180px,220px)_minmax(0,1fr)_minmax(100px,150px)] max-lg:gap-[var(--s-4)] max-sm:grid-cols-1 max-sm:gap-[var(--s-4)]">
                {/* Left Sidebar Filters */}
                <aside
                  className="sticky top-[calc(var(--nav)+var(--s-4))] min-w-0 max-sm:static"
                  aria-label="Filter reviews"
                >
                  <div className="flex flex-col gap-[var(--s-3)] rounded-[var(--r-md)] border border-[var(--line)] bg-bg p-[var(--s-5)] shadow-[0_1px_3px_rgba(0,0,0,0.02)] max-lg:gap-[var(--s-2)] max-lg:px-[var(--s-4)] max-lg:py-[var(--s-3)] max-sm:gap-[var(--s-3)] max-sm:p-[var(--s-4)]">
                    <div className="flex items-center justify-between border-b border-[var(--line)] pb-[var(--s-2)]">
                      <h2 className="text-[length:var(--t-h3)] font-semibold tracking-[-0.02em] text-ink max-lg:text-[length:var(--t-body)]">
                        Filters
                      </h2>
                      <button
                        className="min-h-[36px] cursor-pointer border-0 bg-transparent px-[var(--s-2)] text-[13px] text-muted underline transition-colors hover:text-ink"
                        id="filter-reset-btn"
                        type="button"
                        onClick={handleResetFilters}
                      >
                        Reset
                      </button>
                    </div>

                    <div className="flex min-w-0 flex-col gap-[var(--s-2)]">
                      <label
                        htmlFor="filter-university"
                        className="text-[length:var(--t-small)] font-semibold text-ink max-lg:text-[length:var(--t-label)]"
                      >
                        University
                      </label>
                      <select
                        id="filter-university"
                        className={FILTER_CONTROL_CLASS}
                        value={universityId}
                        onChange={(event) => {
                          setUniversityId(event.target.value);
                          setPage(1);
                        }}
                      >
                        <option value="">All universities</option>
                        {universities.map((uni) => (
                          <option key={uni.id} value={uni.id}>
                            {uni.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex min-w-0 flex-col gap-[var(--s-2)]">
                      <label
                        htmlFor="filter-sentiment"
                        className="text-[length:var(--t-small)] font-semibold text-ink max-lg:text-[length:var(--t-label)]"
                      >
                        Sentiment
                      </label>
                      <select
                        id="filter-sentiment"
                        className={FILTER_CONTROL_CLASS}
                        value={sentiment}
                        onChange={(event) => {
                          setSentiment(event.target.value);
                          setPage(1);
                        }}
                      >
                        <option value="">All sentiments</option>
                        <option value="positive">Positive</option>
                        <option value="neutral">Neutral</option>
                        <option value="negative">Negative</option>
                      </select>
                    </div>

                    <div className="flex min-w-0 flex-col gap-[var(--s-2)]">
                      <label
                        htmlFor="filter-tag"
                        className="text-[length:var(--t-small)] font-semibold text-ink max-lg:text-[length:var(--t-label)]"
                      >
                        Topic
                      </label>
                      <select
                        id="filter-tag"
                        className={FILTER_CONTROL_CLASS}
                        value={tagId}
                        onChange={(event) => {
                          setTagId(event.target.value);
                          setPage(1);
                        }}
                      >
                        <option value="">All topics</option>
                        {activeTags.map((tag) => (
                          <option key={tag.tagId} value={tag.tagId}>
                            {tag.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex min-w-0 flex-col gap-[var(--s-2)]">
                      <label
                        htmlFor="filter-sort"
                        className="text-[length:var(--t-small)] font-semibold text-ink max-lg:text-[length:var(--t-label)]"
                      >
                        Sort by
                      </label>
                      <select
                        id="filter-sort"
                        className={FILTER_CONTROL_CLASS}
                        value={sort}
                        onChange={(event) => {
                          setSort(event.target.value);
                          setPage(1);
                        }}
                      >
                        <option value="newest">Newest first</option>
                        <option value="top">Highest voted</option>
                      </select>
                    </div>
                  </div>
                </aside>

                {/* Center Timeline Feed */}
                <div className="flex min-w-0 flex-col gap-[var(--s-4)]">
                  {/* Quick Composer Bar */}
                  <div
                    className="flex items-center gap-[var(--s-3)] rounded-[var(--r-md)] border border-[var(--line)] bg-bg px-[var(--s-4)] py-[var(--s-3)] shadow-[0_1px_3px_rgba(0,0,0,0.02)] transition-[border-color,box-shadow] duration-150 hover:border-[var(--line-strong)] hover:shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
                    id="feed-composer-prompt"
                  >
                    <div
                      className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-surface text-muted"
                      aria-hidden="true"
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                      </svg>
                    </div>
                    <button
                      className="min-h-[44px] flex-1 cursor-pointer rounded-[var(--r-btn)] border border-transparent bg-surface px-[var(--s-4)] text-left text-[length:var(--t-small)] text-muted transition-[background-color,color,border-color] duration-150 hover:border-[var(--line)] hover:text-ink"
                      id="prompt-open-composer"
                      type="button"
                      onClick={openComposerModal}
                    >
                      What’s your experience? Write an anonymous review…
                    </button>
                  </div>

                  {/* Feed Header */}
                  <div
                    ref={feedHeaderRef}
                    id="feed-header"
                    className="flex scroll-mt-[calc(var(--nav)+var(--s-4))] items-baseline justify-between border-b border-[var(--line)] pb-[var(--s-2)]"
                  >
                    <h2
                      id="feed-count-heading"
                      className="text-[length:var(--t-h3)] font-semibold tracking-[-0.02em] text-ink"
                    >
                      {feedError || (loadingFeed && posts.length === 0)
                        ? "Reviews"
                        : `Reviews (${pagination.total})`}
                    </h2>
                    <span
                      className="text-[length:var(--t-small)] text-muted"
                      id="feed-active-filter-text"
                      aria-live="polite"
                    >
                      {activeFilterSummary}
                    </span>
                  </div>

                  {/* Feed Status / Error Alert */}
                  {feedError ? (
                    <div
                      className="rounded-[var(--r-sm)] border border-[#ffc9c9] bg-[#fff5f5] p-[var(--s-3)] text-[length:var(--t-small)] text-[#c92a2a]"
                      id="feed-status"
                      role="status"
                      aria-live="polite"
                      data-state="error"
                    >
                      {feedError}
                    </div>
                  ) : (
                    <div
                      id="feed-status"
                      role="status"
                      aria-live="polite"
                      className="min-h-0"
                    />
                  )}

                  {/* University Score Banner */}
                  {scoreBanner && universityId ? (
                    <div
                      className="mb-[var(--s-2)] flex flex-wrap items-center justify-between gap-[var(--s-3)] rounded-[var(--r-md)] border border-[var(--line)] bg-surface px-[var(--s-4)] py-[var(--s-3)]"
                      id="feed-score-banner"
                    >
                      <div className="flex flex-wrap items-baseline gap-[var(--s-2)]">
                        <span className="text-[length:var(--t-label)] font-semibold uppercase tracking-[0.05em] text-muted">
                          University Rating
                        </span>
                        <span
                          className="text-[length:var(--t-h3)] font-bold text-ink"
                          id="feed-score-value"
                        >
                          {scoreBanner.overallRating.toFixed(1)} / 5
                        </span>
                        <span
                          className="text-[length:var(--t-small)] text-muted"
                          id="feed-score-desc"
                        >
                          Blended score for {selectedUniversityName} (
                          {scoreBanner.totalReviewCount} verified reviews,{" "}
                          {scoreBanner.totalPostCount} community posts)
                        </span>
                      </div>
                      <Link
                        className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                        id="feed-score-link"
                        to={`/university-reviews?universityId=${encodeURIComponent(universityId)}`}
                      >
                        View ratings breakdown →
                      </Link>
                    </div>
                  ) : null}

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
                      <div className="rounded-[var(--r-md)] border border-dashed border-[var(--line)] px-[var(--s-4)] py-[var(--s-8)] text-center text-muted">
                        <h3 className="mb-[var(--s-2)] text-[18px] text-ink">
                          No reviews found
                        </h3>
                        <p>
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
                        className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                        id="prev-page-btn"
                        type="button"
                        disabled={pagination.page <= 1}
                        onClick={() => handlePageChange(page - 1)}
                      >
                        Previous
                      </button>
                      <span
                        className="text-[length:var(--t-small)] text-muted"
                        id="pagination-info"
                      >
                        Page {pagination.page} of {pagination.totalPages}
                      </span>
                      <button
                        className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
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

                {/* Right Spacer Column */}
                <aside
                  className="sticky top-[calc(var(--nav)+var(--s-4))] min-w-0 max-sm:hidden"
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

      {/* Composer Dialog */}
      <dialog
        ref={composerDialogRef}
        className="chirpy-dialog max-h-[min(90vh,760px)] w-[90vw] max-w-[640px] overflow-y-auto border-0 bg-transparent p-0"
        id="composer-dialog"
        aria-labelledby="composer-dialog-title"
        aria-describedby="composer-dialog-description"
      >
        <div className="flex flex-col gap-[var(--s-4)] rounded-[var(--r-lg)] border border-[var(--line)] bg-bg p-[var(--s-5)] shadow-[0_12px_32px_rgba(0,0,0,0.12)]">
          <div className="flex items-center justify-between">
            <h2
              id="composer-dialog-title"
              className="text-[length:var(--t-h3)] font-semibold text-ink"
            >
              Share your review
            </h2>
            <button
              className="min-h-[44px] min-w-[44px] cursor-pointer border-0 bg-transparent p-[var(--s-2)] text-[18px] text-muted hover:text-ink"
              id="composer-dialog-close"
              type="button"
              aria-label="Close review form"
              onClick={closeComposerModal}
            >
              ✕
            </button>
          </div>
          <p
            className="text-[length:var(--t-small)] leading-[1.45] text-muted"
            id="composer-dialog-description"
          >
            Your review is anonymous. Your username and email are never shown.
          </p>

          {!user ? (
            <div
              className="flex flex-col gap-[var(--s-4)] rounded-[var(--r-sm)] bg-surface p-[var(--s-4)] text-[length:var(--t-small)] text-muted"
              id="composer-unauth"
            >
              <p>
                Sign in to write a review from your university or vote on
                reviews.
              </p>
              <Link
                ref={composerSignInLinkRef}
                className="btn btn--primary"
                to="/"
              >
                Sign in to review
              </Link>
            </div>
          ) : (
            <form
              className="flex flex-col gap-[var(--s-4)]"
              id="composer-form"
              noValidate
              onSubmit={(event) => {
                void handleComposerSubmit(event);
              }}
            >
              <div
                className="flex flex-col gap-0.5 rounded-[var(--r-sm)] border-l-[3px] border-l-accent bg-surface p-[var(--s-3)]"
                id="composer-affiliation"
              >
                <span className="text-[length:var(--t-label)] font-semibold text-muted">
                  Posting for
                </span>
                <strong
                  className="text-[length:var(--t-small)] font-semibold text-ink"
                  id="composer-affiliation-text"
                >
                  {affiliationText}
                </strong>
                {user.isVerified ? (
                  <p
                    className="mt-1 text-[13px] font-medium leading-[1.4] text-mint-ink"
                    id="composer-verification-note"
                    data-state="verified"
                  >
                    Verified student · 2× vote weight active
                  </p>
                ) : (
                  <p
                    className="mt-1 text-[13px] leading-[1.4] text-muted"
                    id="composer-verification-note"
                  >
                    Unverified account ·{" "}
                    <Link
                      className="m-link text-ink underline"
                      to="/verify-edu"
                      onClick={closeComposerModal}
                    >
                      Verify university email
                    </Link>{" "}
                    for 2× vote weight and campus ratings.
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-[var(--s-2)]">
                <label
                  htmlFor="post-sentiment"
                  className="text-[length:var(--t-small)] font-semibold text-ink"
                >
                  Sentiment
                </label>
                <select
                  ref={composerFirstControlRef}
                  id="post-sentiment"
                  name="sentiment"
                  required
                  className={`${MODAL_CONTROL_CLASS} min-h-[44px]`}
                  value={composerSentiment}
                  onChange={(event) => setComposerSentiment(event.target.value)}
                >
                  <option value="positive">Positive experience</option>
                  <option value="neutral">Neutral / Balanced</option>
                  <option value="negative">Negative / Critical</option>
                </select>
              </div>

              <fieldset className="m-0 flex flex-col gap-[var(--s-2)] border-0 p-0">
                <legend className="mb-[var(--s-2)] text-[length:var(--t-small)] font-semibold text-ink">
                  Topics (select up to 3)
                </legend>
                <div
                  className="flex flex-wrap gap-[var(--s-2)]"
                  id="composer-tags-container"
                  role="group"
                  aria-label="Topic tags"
                >
                  {activeTags.length === 0 ? (
                    <span className="text-[length:var(--t-small)] text-muted">
                      Loading topics...
                    </span>
                  ) : (
                    activeTags.map((tag) => {
                      const checked = composerTags.includes(tag.tagId);
                      return (
                        <label
                          key={tag.tagId}
                          className={`tag-pill-check relative inline-flex min-h-[44px] cursor-pointer select-none items-center gap-[var(--s-1)] rounded-[var(--r-btn)] border px-3 py-2 text-[13px] transition-all duration-150 ${
                            checked
                              ? "border-ink bg-ink text-white"
                              : "border-[var(--line)] text-muted hover:border-ink hover:text-ink"
                          }`}
                        >
                          <input
                            type="checkbox"
                            name="tags"
                            value={tag.tagId}
                            checked={checked}
                            onChange={() => handleToggleComposerTag(tag.tagId)}
                            className="absolute h-0 w-0 opacity-0"
                          />
                          <span>#{tag.name}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              </fieldset>

              <div className="flex flex-col gap-[var(--s-2)]">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="post-content"
                    className="text-[length:var(--t-small)] font-semibold text-ink"
                  >
                    Your review
                  </label>
                  <span
                    className={`text-[length:var(--t-label)] ${
                      composerContent.length > 2000
                        ? "text-[#c92a2a]"
                        : "text-muted"
                    }`}
                    id="char-counter"
                  >
                    {composerContent.length} / 2000
                  </span>
                </div>
                <textarea
                  id="post-content"
                  name="content"
                  rows={5}
                  minLength={10}
                  maxLength={2000}
                  required
                  placeholder="Describe coursework quality, teaching support, facilities, or campus life..."
                  className={`${MODAL_CONTROL_CLASS} min-h-[100px] resize-y leading-[1.5]`}
                  value={composerContent}
                  onChange={(event) => setComposerContent(event.target.value)}
                />
              </div>

              <button
                className="btn btn--primary h-[44px] w-full"
                id="composer-submit-btn"
                type="submit"
                disabled={composerSubmitting}
              >
                Publish review
              </button>
              <p
                className="chirpy-status text-[length:var(--t-small)]"
                id="composer-status"
                role="status"
                aria-live="polite"
                data-state={composerStatus.state || undefined}
              >
                {composerStatus.text}
              </p>
            </form>
          )}
        </div>
      </dialog>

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
