import { useCallback, useEffect, useState, type ReactElement } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ConfirmDialog, type ConfirmModalState } from "../components/ConfirmDialog";
import { ArrowIcon } from "../components/FormField";
import { Navbar } from "../components/Navbar";
import {
  deleteJson,
  getCurrentUser,
  getJson,
  isRecord,
  logoutUser,
  redirectIfProfileIncomplete,
  type SessionUser,
} from "../lib/api";
import { formatMonthYear, formatShortDate } from "../lib/format";
import { usePageSetup } from "../lib/tasteKit";

export type MyPostStatus = "pending" | "published" | "hidden" | "rejected";

export type MyPostItem = {
  postId: string;
  title: string | null;
  content: string;
  sentiment: "positive" | "neutral" | "negative" | string;
  status: MyPostStatus;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  university: { universityId: string; name: string; shortName: string };
  department: { departmentId: string; name: string; abbreviation: string };
  tags: { tagId: string; name: string }[];
};

export type UserProfileSummary = {
  userId: string;
  username: string;
  isVerified: boolean;
  role: string;
  createdAt: string;
  university: {
    universityId: string;
    name: string;
    shortName: string;
  };
  department: {
    departmentId: string;
    name: string;
    abbreviation: string;
  };
  stats: {
    totalPosts: number;
    approvedPosts: number;
    pendingPosts: number;
    rejectedPosts: number;
    hiddenPosts: number;
    endorsementsReceived: number;
  };
  hasRatedUniversity: boolean;
};

type PostFilter = "all" | MyPostStatus;

type Pagination = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

const PAGE_SIZE = 20;

const STATUS_META: Record<MyPostStatus, { label: string; className: string }> = {
  pending: {
    label: "Pending approval",
    className: "border border-[#fcd34d] bg-[#fef3c7] text-[#b45309]",
  },
  published: {
    label: "Approved",
    className: "border border-[#86efac] bg-[#dcfce7] text-[#15803d]",
  },
  rejected: {
    label: "Rejected",
    className: "border border-[#fca5a5] bg-[#fee2e2] text-[#b91c1c]",
  },
  hidden: {
    label: "Hidden",
    className: "border border-[rgba(35,35,35,0.16)] bg-[#f3f4f6] text-[#4b5563]",
  },
};

const SENTIMENT_META: Record<string, { label: string; className: string }> = {
  positive: {
    label: "Positive",
    className:
      "border border-[rgba(12,166,120,0.28)] bg-[#e6fcf5] text-[#0b6e4f]",
  },
  neutral: {
    label: "Neutral",
    className:
      "border border-[rgba(35,35,35,0.16)] bg-[#efefef] text-[#3d3d3d]",
  },
  negative: {
    label: "Negative",
    className:
      "border border-[rgba(201,42,42,0.26)] bg-[#fff0f0] text-[#b42318]",
  },
};

const EMPTY_FILTER_LABELS: Record<PostFilter, string> = {
  all: "You have not submitted any reviews yet.",
  published: "No approved reviews yet.",
  pending: "No reviews waiting for approval.",
  rejected: "No rejected reviews.",
  hidden: "No hidden reviews.",
};

export function ProfilePage(): ReactElement {
  usePageSetup("UniOpinion: Profile");

  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [profile, setProfile] = useState<UserProfileSummary | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");

  const [statusFilter, setStatusFilter] = useState<PostFilter>("all");
  const [posts, setPosts] = useState<MyPostItem[]>([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<Pagination>({
    total: 0,
    page: 1,
    limit: PAGE_SIZE,
    totalPages: 1,
  });
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(
    null,
  );
  const [busyPostId, setBusyPostId] = useState<string | null>(null);

  useEffect(() => {
    if (
      isRecord(location.state) &&
      typeof location.state.submittedNotice === "string" &&
      location.state.submittedNotice.trim()
    ) {
      setNotice(location.state.submittedNotice.trim());
      navigate(`${location.pathname}${location.search}`, {
        replace: true,
        state: null,
      });
    }
  }, [location.pathname, location.search, location.state, navigate]);

  const loadProfile = useCallback(async () => {
    setProfileLoading(true);
    setProfileError("");
    try {
      const data = await getJson<{ profile?: UserProfileSummary }>(
        "/api/profile/me",
        "Could not load your profile.",
      );
      setProfile(data.profile ?? null);
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Could not load your profile.",
      );
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const loadMyPosts = useCallback(
    async (targetPage: number, filter: PostFilter) => {
      setPostsLoading(true);
      setPostsError("");
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: String(PAGE_SIZE),
        });
        if (filter !== "all") {
          params.set("status", filter);
        }
        const data = await getJson<{
          posts?: MyPostItem[];
          pagination?: Pagination;
        }>(`/api/posts/mine?${params.toString()}`);
        setPosts(Array.isArray(data.posts) ? data.posts : []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
      } catch (err) {
        setPostsError(
          err instanceof Error ? err.message : "Could not load your reviews.",
        );
      } finally {
        setPostsLoading(false);
      }
    },
    [],
  );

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
      } finally {
        if (!cancelled) setAuthChecked(true);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!authChecked) return;
    if (!user) {
      setProfileLoading(false);
      setPostsLoading(false);
      return;
    }
    void loadProfile();
  }, [authChecked, loadProfile, user]);

  useEffect(() => {
    if (!authChecked || !user) return;
    void loadMyPosts(page, statusFilter);
  }, [authChecked, loadMyPosts, page, statusFilter, user]);

  async function handleLogout(): Promise<void> {
    await logoutUser();
    navigate("/");
  }

  function handleFilterChange(nextFilter: PostFilter): void {
    if (nextFilter === statusFilter) return;
    setStatusFilter(nextFilter);
    setPage(1);
  }

  function requestDeletePost(post: MyPostItem): void {
    setConfirmModal({
      title: "Delete review?",
      message:
        "Are you sure you want to delete this review? This action cannot be undone.",
      onConfirm: async () => {
        setBusyPostId(post.postId);
        setPostsError("");
        try {
          await deleteJson(`/api/posts/${encodeURIComponent(post.postId)}`);
          setNotice("Review deleted successfully.");
          if (posts.length <= 1 && page > 1) {
            setPage((prev) => Math.max(1, prev - 1));
          } else {
            await loadMyPosts(page, statusFilter);
          }
          await loadProfile();
        } catch (err) {
          setPostsError(
            err instanceof Error
              ? err.message
              : "Could not delete this review.",
          );
        } finally {
          setBusyPostId(null);
        }
      },
    });
  }

  const displayUsername = profile?.username || user?.username || "";
  const isVerified = profile ? profile.isVerified : Boolean(user?.isVerified);
  const stats = profile?.stats;

  const filterTabs: { key: PostFilter; label: string; count?: number }[] = [
    { key: "all", label: "All", count: stats?.totalPosts },
    { key: "published", label: "Approved", count: stats?.approvedPosts },
    { key: "pending", label: "Pending", count: stats?.pendingPosts },
    { key: "rejected", label: "Rejected", count: stats?.rejectedPosts },
  ];

  return (
    <>
      <Navbar
        skipHref="#profile-main"
        active="profile"
        user={user}
        showSessionActions
        onLogout={handleLogout}
      />

      <main id="profile-main" className="pt-[var(--nav)]">
        <section
          className="page-section page-section--full"
          data-enter=""
          aria-labelledby="profile-heading"
        >
          <div className="wrap">
            <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-[var(--s-5)] pt-[var(--s-5)] pb-[var(--s-9)] max-sm:pt-[var(--s-4)]">
              {!authChecked ? (
                <div
                  className="flex flex-col gap-[var(--s-4)]"
                  aria-busy="true"
                >
                  <div className="shimmer-card min-h-[180px] rounded-[var(--r-md)] border border-[var(--line)]" />
                  <div className="[display:grid] grid-cols-1 gap-[var(--s-5)] lg:grid-cols-12">
                    <div className="shimmer-card min-h-[220px] rounded-[var(--r-md)] border border-[var(--line)] lg:col-span-4" />
                    <div className="shimmer-card min-h-[220px] rounded-[var(--r-md)] border border-[var(--line)] lg:col-span-8" />
                  </div>
                </div>
              ) : !user ? (
                <div
                  id="profile-unauth"
                  className="mx-auto flex w-full max-w-[680px] flex-col gap-[var(--s-4)] rounded-[var(--r-md)] border border-[var(--line)] bg-surface p-[var(--s-6)]"
                >
                  <div className="flex flex-col gap-1">
                    <h1
                      id="profile-heading"
                      className="font-display text-[24px] font-medium leading-[1.2] tracking-[-0.025em] text-ink"
                    >
                      Sign in to view your profile
                    </h1>
                    <p className="max-w-[54ch] text-[length:var(--t-small)] leading-[1.55] text-support">
                      View your campus affiliation, track review approval
                      status, and manage your submitted posts.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-[var(--s-3)] max-sm:flex-col max-sm:items-stretch">
                    <Link className="btn btn--primary max-sm:w-full" to="/">
                      <span>Sign in</span>
                      <ArrowIcon />
                    </Link>
                    <Link
                      className="btn btn--secondary max-sm:w-full"
                      to="/posts"
                    >
                      Back to reviews
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  {/* Profile Header (avatar-free editorial identity band) */}
                  <header className="rounded-[var(--r-md)] border border-[var(--line)] bg-bg p-[var(--s-6)] shadow-[0_1px_3px_rgba(0,0,0,0.02)] max-sm:p-[var(--s-4)]">
                    <div className="flex flex-wrap items-end justify-between gap-[var(--s-4)] max-sm:flex-col max-sm:items-stretch">
                      <div className="flex min-w-0 flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h1
                            id="profile-heading"
                            className="break-words font-display text-[clamp(26px,2.4vw,34px)] font-medium leading-[1.15] tracking-[-0.032em] text-ink"
                          >
                            @{displayUsername}
                          </h1>
                          {isVerified ? (
                            <span
                              className="inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,#1c6b43_30%,var(--line))] bg-[color-mix(in_oklab,var(--p-accent)_40%,var(--p-bg))] px-2.5 py-0.5 text-[12px] font-semibold text-mint-ink"
                              title="Verified university student"
                            >
                              <svg
                                width="12"
                                height="12"
                                viewBox="0 0 16 16"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                              </svg>
                              Verified student
                            </span>
                          ) : null}
                        </div>

                        {profile ? (
                          <>
                            <p className="text-[15px] leading-[1.45] text-[#454545]">
                              {profile.university.name}{" "}
                              <span className="text-muted/65" aria-hidden="true">
                                ·
                              </span>{" "}
                              {profile.department.name} (
                              {profile.department.abbreviation})
                            </p>
                            <p className="mono text-[12px] text-support">
                              Member since {formatMonthYear(profile.createdAt)}
                            </p>
                          </>
                        ) : profileLoading ? (
                          <p className="text-[length:var(--t-small)] text-support">
                            Loading campus details…
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-[var(--s-2)] max-sm:flex-col max-sm:items-stretch">
                        {!isVerified ? (
                          <Link
                            to="/verify-edu"
                            className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--r-btn)] border border-[color-mix(in_oklab,#1c6b43_35%,var(--line))] bg-[color-mix(in_oklab,var(--p-accent)_35%,var(--p-bg))] px-[var(--s-4)] text-[length:var(--t-small)] font-semibold text-mint-ink no-underline transition-colors hover:bg-[color-mix(in_oklab,var(--p-accent)_55%,var(--p-bg))] max-sm:w-full"
                          >
                            Verify student email
                          </Link>
                        ) : null}
                        <Link
                          to="/write-review"
                          className="btn btn--primary max-sm:w-full"
                        >
                          <span>Write a review</span>
                          <ArrowIcon />
                        </Link>
                      </div>
                    </div>

                    {/* Summary Stat Strip */}
                    {stats ? (
                      <div className="mt-[var(--s-5)] [display:grid] grid-cols-2 gap-[var(--s-3)] border-t border-[var(--line)] pt-[var(--s-4)] sm:grid-cols-4">
                        <div className="rounded-[var(--r-sm)] border border-[var(--line)] bg-surface/75 px-[var(--s-4)] py-[var(--s-3)]">
                          <div className="text-[12px] font-medium text-support">
                            Total posts
                          </div>
                          <div className="mt-1 text-[22px] font-semibold leading-none tabular-nums text-ink">
                            {stats.totalPosts}
                          </div>
                        </div>
                        <div className="rounded-[var(--r-sm)] border border-[var(--line)] bg-surface/75 px-[var(--s-4)] py-[var(--s-3)]">
                          <div className="text-[12px] font-medium text-support">
                            Approved
                          </div>
                          <div className="mt-1 text-[22px] font-semibold leading-none tabular-nums text-[#15803d]">
                            {stats.approvedPosts}
                          </div>
                        </div>
                        <div className="rounded-[var(--r-sm)] border border-[var(--line)] bg-surface/75 px-[var(--s-4)] py-[var(--s-3)]">
                          <div className="text-[12px] font-medium text-support">
                            Pending
                          </div>
                          <div className="mt-1 text-[22px] font-semibold leading-none tabular-nums text-[#b45309]">
                            {stats.pendingPosts}
                          </div>
                        </div>
                        <div className="rounded-[var(--r-sm)] border border-[var(--line)] bg-surface/75 px-[var(--s-4)] py-[var(--s-3)]">
                          <div className="text-[12px] font-medium text-support">
                            Endorsements
                          </div>
                          <div className="mt-1 text-[22px] font-semibold leading-none tabular-nums text-ink">
                            {stats.endorsementsReceived}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </header>

                  {profileError ? (
                    <div
                      id="profile-error"
                      role="status"
                      aria-live="polite"
                      data-state="error"
                      className="rounded-[var(--r-md)] border border-[color-mix(in_oklab,#a22d25_28%,transparent)] bg-bg px-[var(--s-4)] py-[var(--s-3)] text-[length:var(--t-small)] text-danger"
                    >
                      {profileError}
                    </div>
                  ) : null}

                  {/* Facebook-style 2-Column Body: Sticky Intro Left + Posts Feed Right */}
                  <div className="[display:grid] grid-cols-1 items-start gap-[var(--s-5)] lg:grid-cols-12">
                    {/* Left Column: Intro */}
                    <aside
                      aria-label="Profile intro"
                      className="lg:sticky lg:top-[calc(var(--nav)+var(--s-4))] lg:col-span-4"
                    >
                      <div className="flex flex-col gap-[var(--s-4)] rounded-[var(--r-md)] border border-[var(--line)] bg-surface/65 p-[var(--s-5)]">
                        <h2 className="font-display text-[17px] font-semibold tracking-[-0.015em] text-ink">
                          Intro
                        </h2>

                        {profileLoading && !profile ? (
                          <div className="flex flex-col gap-3" aria-busy="true">
                            <div className="shimmer-card h-10 rounded-[var(--r-sm)]" />
                            <div className="shimmer-card h-10 rounded-[var(--r-sm)]" />
                            <div className="shimmer-card h-10 rounded-[var(--r-sm)]" />
                          </div>
                        ) : profile ? (
                          <dl className="m-0 flex flex-col gap-[var(--s-3)] text-[length:var(--t-small)]">
                            <div className="flex flex-col gap-0.5">
                              <dt className="text-[12px] font-medium text-support">
                                University
                              </dt>
                              <dd className="m-0 font-medium text-ink">
                                {profile.university.name} (
                                {profile.university.shortName})
                              </dd>
                            </div>

                            <div className="flex flex-col gap-0.5">
                              <dt className="text-[12px] font-medium text-support">
                                Department
                              </dt>
                              <dd className="m-0 font-medium text-ink">
                                {profile.department.name} ·{" "}
                                {profile.department.abbreviation}
                              </dd>
                            </div>

                            <div className="flex flex-col gap-0.5 border-t border-[var(--line)] pt-[var(--s-3)]">
                              <dt className="text-[12px] font-medium text-support">
                                Student verification
                              </dt>
                              <dd className="m-0">
                                {profile.isVerified ? (
                                  <span className="font-medium text-mint-ink">
                                    Verified via university .edu email
                                  </span>
                                ) : (
                                  <span className="text-support">
                                    Not verified yet ·{" "}
                                    <Link
                                      to="/verify-edu"
                                      className="font-semibold text-ink underline underline-offset-2"
                                    >
                                      Verify .edu email
                                    </Link>
                                  </span>
                                )}
                              </dd>
                            </div>

                            <div className="flex flex-col gap-0.5 border-t border-[var(--line)] pt-[var(--s-3)]">
                              <dt className="text-[12px] font-medium text-support">
                                University rating
                              </dt>
                              <dd className="m-0">
                                {profile.hasRatedUniversity ? (
                                  <span className="text-mint-ink">
                                    Submitted ·{" "}
                                    <Link
                                      to="/university-reviews"
                                      className="font-semibold text-ink underline underline-offset-2"
                                    >
                                      View ratings
                                    </Link>
                                  </span>
                                ) : (
                                  <span className="text-support">
                                    Not submitted yet ·{" "}
                                    <Link
                                      to="/rate-university"
                                      className="font-semibold text-ink underline underline-offset-2"
                                    >
                                      Rate your university
                                    </Link>
                                  </span>
                                )}
                              </dd>
                            </div>
                          </dl>
                        ) : (
                          <p className="text-[length:var(--t-small)] text-support">
                            Profile details are currently unavailable.
                          </p>
                        )}
                      </div>
                    </aside>

                    {/* Right Column: Posts Section */}
                    <section
                      aria-labelledby="profile-posts-heading"
                      className="flex min-w-0 flex-col gap-[var(--s-4)] lg:col-span-8"
                    >
                      <div className="flex flex-col gap-[var(--s-3)] rounded-[var(--r-md)] border border-[var(--line)] bg-bg p-[var(--s-5)] shadow-[0_1px_3px_rgba(0,0,0,0.02)] max-sm:p-[var(--s-4)]">
                        <div className="flex flex-col gap-0.5">
                          <h2
                            id="profile-posts-heading"
                            className="font-display text-[20px] font-medium leading-[1.25] tracking-[-0.02em] text-ink"
                          >
                            Posts
                          </h2>
                          <p className="text-[length:var(--t-small)] text-support">
                            New reviews wait for admin approval before appearing
                            in the public feed.
                          </p>
                        </div>

                        <div
                          role="tablist"
                          aria-label="Filter posts by status"
                          className="flex flex-wrap items-center gap-1.5"
                        >
                          {filterTabs.map((tab) => {
                            const isSelected = statusFilter === tab.key;
                            return (
                              <button
                                key={tab.key}
                                type="button"
                                role="tab"
                                aria-selected={isSelected}
                                onClick={() => handleFilterChange(tab.key)}
                                className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:px-3 ${
                                  isSelected
                                    ? "border border-ink bg-ink font-semibold text-white"
                                    : "border border-[var(--line)] bg-bg font-medium text-[#454545] hover:bg-surface"
                                }`}
                              >
                                <span>{tab.label}</span>
                                {typeof tab.count === "number" ? (
                                  <span
                                    className={`tabular-nums ${
                                      isSelected
                                        ? "text-white/80"
                                        : "text-support"
                                    }`}
                                  >
                                    ({tab.count})
                                  </span>
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {notice ? (
                        <div
                          id="profile-notice"
                          role="status"
                          aria-live="polite"
                          data-state="success"
                          className="flex items-center justify-between gap-[var(--s-3)] rounded-[var(--r-md)] border border-[color-mix(in_oklab,#1c6b43_30%,var(--line))] bg-[color-mix(in_oklab,var(--p-accent)_28%,var(--p-bg))] px-[var(--s-4)] py-[var(--s-3)] text-[length:var(--t-small)] font-medium text-mint-ink"
                        >
                          <span>{notice}</span>
                          <button
                            type="button"
                            aria-label="Dismiss notice"
                            onClick={() => setNotice("")}
                            className="inline-flex min-h-[32px] min-w-[32px] cursor-pointer items-center justify-center rounded-[var(--r-sm)] border-0 bg-transparent text-mint-ink transition-colors hover:bg-black/5 max-lg:min-h-[44px] max-lg:min-w-[44px]"
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 16 16"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              aria-hidden="true"
                            >
                              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
                            </svg>
                          </button>
                        </div>
                      ) : null}

                      {postsError ? (
                        <div
                          id="profile-posts-error"
                          role="status"
                          aria-live="polite"
                          data-state="error"
                          className="rounded-[var(--r-md)] border border-[color-mix(in_oklab,#a22d25_28%,transparent)] bg-bg px-[var(--s-4)] py-[var(--s-3)] text-[length:var(--t-small)] text-danger"
                        >
                          {postsError}
                        </div>
                      ) : null}

                      {postsLoading ? (
                        <div
                          className="flex flex-col gap-[var(--s-3)]"
                          aria-busy="true"
                        >
                          <div className="shimmer-card min-h-[140px] rounded-[var(--r-md)] border border-[var(--line)]" />
                          <div className="shimmer-card min-h-[140px] rounded-[var(--r-md)] border border-[var(--line)]" />
                        </div>
                      ) : posts.length === 0 ? (
                        <div className="flex flex-col items-center gap-[var(--s-3)] rounded-[var(--r-md)] border border-dashed border-[var(--line)] px-[var(--s-4)] py-[var(--s-8)] text-center">
                          <p className="text-[length:var(--t-body)] font-medium text-ink">
                            {EMPTY_FILTER_LABELS[statusFilter]}
                          </p>
                          {statusFilter === "all" ? (
                            <>
                              <p className="text-[length:var(--t-small)] text-support">
                                Share your campus experience to help prospective
                                students.
                              </p>
                              <Link
                                className="btn btn--primary"
                                to="/write-review"
                              >
                                <span>Write a review</span>
                                <ArrowIcon />
                              </Link>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn--secondary btn--sm"
                              onClick={() => handleFilterChange("all")}
                            >
                              Show all posts
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-[var(--s-3)]">
                          {posts.map((post) => {
                            const statusMeta =
                              STATUS_META[post.status] ?? STATUS_META.pending;
                            const sentimentMeta =
                              SENTIMENT_META[post.sentiment] ??
                              SENTIMENT_META.neutral;
                            const canEdit =
                              post.status === "pending" ||
                              post.status === "rejected";
                            const isBusy = busyPostId === post.postId;

                            return (
                              <article
                                key={post.postId}
                                id={`my-post-${post.postId}`}
                                className="flex min-w-0 flex-col gap-[var(--s-3)] overflow-hidden rounded-[var(--r-md)] border border-[var(--line)] bg-bg px-[var(--s-5)] py-[var(--s-4)] shadow-[0_1px_3px_rgba(0,0,0,0.02)] max-sm:px-[var(--s-4)]"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-[var(--s-2)]">
                                  <div className="flex flex-wrap items-center gap-[var(--s-2)]">
                                    <span
                                      className={`inline-flex items-center rounded-[var(--r-sm)] px-2.5 py-[3px] text-[12px] font-semibold ${statusMeta.className}`}
                                    >
                                      {statusMeta.label}
                                    </span>
                                    <span
                                      className={`inline-flex items-center rounded-[var(--r-sm)] px-2 py-[3px] text-[12px] font-medium ${sentimentMeta.className}`}
                                    >
                                      {sentimentMeta.label}
                                    </span>
                                  </div>
                                  <div className="mono flex flex-wrap items-center gap-x-[var(--s-2)] gap-y-1 text-[12px] text-support">
                                    <span>
                                      Submitted {formatShortDate(post.createdAt)}
                                    </span>
                                    {post.status === "published" &&
                                    post.publishedAt ? (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>
                                          Approved{" "}
                                          {formatShortDate(post.publishedAt)}
                                        </span>
                                      </>
                                    ) : null}
                                  </div>
                                </div>

                                <div className="text-[12px] font-medium text-support">
                                  {post.university.name} · {post.department.name}
                                </div>

                                <div className="flex min-w-0 flex-col gap-1.5">
                                  {post.title ? (
                                    <h3 className="break-words [overflow-wrap:anywhere] font-display text-[19px] font-medium leading-[1.3] tracking-[-0.02em] text-ink">
                                      {post.title}
                                    </h3>
                                  ) : null}
                                  <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[length:var(--t-body)] leading-[1.6] text-ink">
                                    {post.content}
                                  </p>
                                </div>

                                {post.status === "rejected" ? (
                                  <div className="min-w-0 rounded-[var(--r-sm)] border border-[#fca5a5] bg-[#fef2f2] px-[var(--s-3)] py-[var(--s-2)] text-[length:var(--t-small)] text-[#991b1b] break-words [overflow-wrap:anywhere]">
                                    {post.rejectionReason ? (
                                      <span>
                                        <strong>Rejection reason:</strong>{" "}
                                        {post.rejectionReason}
                                      </span>
                                    ) : (
                                      <span>
                                        This review was turned down by an admin.
                                        Edit it to address feedback and resubmit
                                        for approval.
                                      </span>
                                    )}
                                  </div>
                                ) : null}

                                <div className="flex flex-wrap items-center justify-between gap-[var(--s-2)] border-t border-[var(--line)] pt-[var(--s-3)]">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {post.tags.map((tag) => (
                                      <span
                                        key={tag.tagId}
                                        className="inline-flex items-center rounded-[var(--r-btn)] border border-[var(--line)] bg-surface px-2.5 py-0.5 text-[12px] font-medium text-support"
                                      >
                                        #{tag.name}
                                      </span>
                                    ))}
                                  </div>
                                  <div className="ml-auto flex flex-wrap items-center gap-[var(--s-2)]">
                                    {canEdit ? (
                                      <button
                                        type="button"
                                        className="btn btn--secondary btn--sm"
                                        disabled={isBusy}
                                        onClick={() =>
                                          navigate(
                                            `/write-review?edit=${encodeURIComponent(post.postId)}`,
                                            { state: { editPost: post } },
                                          )
                                        }
                                      >
                                        {post.status === "rejected"
                                          ? "Edit & resubmit"
                                          : "Edit"}
                                      </button>
                                    ) : null}
                                    <button
                                      type="button"
                                      className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-[var(--r-btn)] border border-[#fca5a5] bg-white px-[var(--s-3)] text-[length:var(--t-small)] font-semibold text-[#b91c1c] transition-colors hover:border-[#ef4444] hover:bg-[#fee2e2] disabled:cursor-not-allowed disabled:opacity-50"
                                      disabled={isBusy}
                                      onClick={() => requestDeletePost(post)}
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </div>
                              </article>
                            );
                          })}

                          {pagination.totalPages > 1 ? (
                            <div className="flex items-center justify-between rounded-[var(--r-md)] border border-[var(--line)] bg-white px-[var(--s-4)] py-[var(--s-3)]">
                              <button
                                type="button"
                                className="btn btn--secondary h-[40px] px-[var(--s-3)] text-[13px]"
                                disabled={pagination.page <= 1}
                                onClick={() =>
                                  setPage((prev) => Math.max(1, prev - 1))
                                }
                              >
                                Previous
                              </button>
                              <span className="text-[length:var(--t-small)] text-support">
                                Page {pagination.page} of{" "}
                                {pagination.totalPages} ({pagination.total}{" "}
                                reviews)
                              </span>
                              <button
                                type="button"
                                className="btn btn--secondary h-[40px] px-[var(--s-3)] text-[13px]"
                                disabled={
                                  pagination.page >= pagination.totalPages
                                }
                                onClick={() => setPage((prev) => prev + 1)}
                              >
                                Next
                              </button>
                            </div>
                          ) : null}
                        </div>
                      )}
                    </section>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>
      </main>

      <ConfirmDialog
        modal={confirmModal}
        onClose={() => setConfirmModal(null)}
        confirmLabel="Delete"
        danger
        dialogId="profile-post-delete-dialog"
      />
    </>
  );
}
