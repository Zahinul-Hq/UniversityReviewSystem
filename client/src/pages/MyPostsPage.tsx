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
import { formatShortDate } from "../lib/format";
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
    className:
      "border border-[#fcd34d] bg-[#fef3c7] text-[#b45309]",
  },
  published: {
    label: "Approved",
    className:
      "border border-[#86efac] bg-[#dcfce7] text-[#15803d]",
  },
  rejected: {
    label: "Rejected",
    className:
      "border border-[#fca5a5] bg-[#fee2e2] text-[#b91c1c]",
  },
  hidden: {
    label: "Hidden",
    className:
      "border border-[rgba(35,35,35,0.16)] bg-[#f3f4f6] text-[#4b5563]",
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

export function MyPostsPage(): ReactElement {
  usePageSetup("Chirpy: My Posts");

  const navigate = useNavigate();
  const location = useLocation();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [posts, setPosts] = useState<MyPostItem[]>([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<Pagination>({
    total: 0,
    page: 1,
    limit: PAGE_SIZE,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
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

  const loadMyPosts = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError("");
    try {
      const data = await getJson<{
        posts?: MyPostItem[];
        pagination?: Pagination;
      }>(`/api/posts/mine?page=${targetPage}&limit=${PAGE_SIZE}`);
      setPosts(Array.isArray(data.posts) ? data.posts : []);
      if (data.pagination) {
        setPagination(data.pagination);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load your reviews.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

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
      setLoading(false);
      return;
    }
    void loadMyPosts(page);
  }, [authChecked, loadMyPosts, page, user]);

  async function handleLogout(): Promise<void> {
    await logoutUser();
    navigate("/");
  }

  function requestDeletePost(post: MyPostItem): void {
    setConfirmModal({
      title: "Delete review?",
      message:
        "Are you sure you want to delete this review? This action cannot be undone.",
      onConfirm: async () => {
        setBusyPostId(post.postId);
        setError("");
        try {
          await deleteJson(`/api/posts/${encodeURIComponent(post.postId)}`);
          setNotice("Review deleted successfully.");
          if (posts.length <= 1 && page > 1) {
            setPage((prev) => Math.max(1, prev - 1));
          } else {
            await loadMyPosts(page);
          }
        } catch (err) {
          setError(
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

  return (
    <>
      <Navbar
        skipHref="#my-posts-main"
        active="my-posts"
        user={user}
        showSessionActions
        onLogout={handleLogout}
      />

      <main id="my-posts-main" className="pt-[var(--nav)]">
        <section
          className="page-section page-section--full"
          data-enter=""
          aria-labelledby="my-posts-heading"
        >
          <div className="wrap">
            <div className="mx-auto flex w-full max-w-[820px] flex-col gap-[var(--s-5)] pt-[var(--s-5)] pb-[var(--s-9)] max-sm:pt-[var(--s-4)]">
              <header className="flex flex-wrap items-end justify-between gap-[var(--s-4)] border-b border-[var(--line)] pb-[var(--s-4)] max-sm:flex-col max-sm:items-stretch">
                <div className="flex flex-col gap-1">
                  <h1
                    id="my-posts-heading"
                    className="font-display text-[clamp(24px,2.2vw,32px)] font-medium leading-[1.16] tracking-[-0.032em] text-ink"
                  >
                    My posts
                  </h1>
                  <p className="text-[length:var(--t-small)] text-support">
                    New reviews wait for admin approval before appearing in the
                    public feed.
                  </p>
                </div>
                {user ? (
                  <Link
                    to="/write-review"
                    className="btn btn--primary max-sm:w-full"
                  >
                    <span>Write a review</span>
                    <ArrowIcon />
                  </Link>
                ) : null}
              </header>

              {notice ? (
                <div
                  id="my-posts-notice"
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

              {error ? (
                <div
                  id="my-posts-error"
                  role="status"
                  aria-live="polite"
                  data-state="error"
                  className="rounded-[var(--r-md)] border border-[color-mix(in_oklab,#a22d25_28%,transparent)] bg-bg px-[var(--s-4)] py-[var(--s-3)] text-[length:var(--t-small)] text-danger"
                >
                  {error}
                </div>
              ) : null}

              {!authChecked || loading ? (
                <div className="flex flex-col gap-[var(--s-3)]" aria-busy="true">
                  <div className="shimmer-card min-h-[140px] rounded-[var(--r-md)] border border-[var(--line)]" />
                  <div className="shimmer-card min-h-[140px] rounded-[var(--r-md)] border border-[var(--line)]" />
                </div>
              ) : !user ? (
                <div
                  id="my-posts-unauth"
                  className="flex flex-col gap-[var(--s-4)] rounded-[var(--r-md)] border border-[var(--line)] bg-surface p-[var(--s-5)]"
                >
                  <div className="flex flex-col gap-1">
                    <h2 className="font-display text-[20px] font-medium leading-[1.25] tracking-[-0.02em] text-ink">
                      Sign in to view your posts
                    </h2>
                    <p className="max-w-[54ch] text-[length:var(--t-small)] leading-[1.55] text-support">
                      Track approval status, edit pending or rejected reviews,
                      and manage your submissions.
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
              ) : posts.length === 0 ? (
                <div className="flex flex-col items-center gap-[var(--s-3)] rounded-[var(--r-md)] border border-dashed border-[var(--line)] px-[var(--s-4)] py-[var(--s-8)] text-center">
                  <p className="text-[length:var(--t-body)] font-medium text-ink">
                    You have not submitted any reviews yet.
                  </p>
                  <p className="text-[length:var(--t-small)] text-support">
                    Share your campus experience to help prospective students.
                  </p>
                  <Link className="btn btn--primary" to="/write-review">
                    <span>Write a review</span>
                    <ArrowIcon />
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col gap-[var(--s-3)]">
                  {posts.map((post) => {
                    const statusMeta =
                      STATUS_META[post.status] ?? STATUS_META.pending;
                    const sentimentMeta =
                      SENTIMENT_META[post.sentiment] ?? SENTIMENT_META.neutral;
                    const canEdit =
                      post.status === "pending" || post.status === "rejected";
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
                            <span>Submitted {formatShortDate(post.createdAt)}</span>
                            {post.status === "published" && post.publishedAt ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>
                                  Approved {formatShortDate(post.publishedAt)}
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
                            <h2 className="break-words [overflow-wrap:anywhere] font-display text-[19px] font-medium leading-[1.3] tracking-[-0.02em] text-ink">
                              {post.title}
                            </h2>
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
                                This review was turned down by an admin. Edit it
                                to address feedback and resubmit for approval.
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
                        Page {pagination.page} of {pagination.totalPages} (
                        {pagination.total} reviews)
                      </span>
                      <button
                        type="button"
                        className="btn btn--secondary h-[40px] px-[var(--s-3)] text-[13px]"
                        disabled={pagination.page >= pagination.totalPages}
                        onClick={() => setPage((prev) => prev + 1)}
                      >
                        Next
                      </button>
                    </div>
                  ) : null}
                </div>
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
        dialogId="my-post-delete-dialog"
      />
    </>
  );
}
