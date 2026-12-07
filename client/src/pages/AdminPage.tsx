import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Navbar } from "../components/Navbar";
import {
  deleteJson,
  getCurrentUser,
  getJson,
  logoutUser,
  patchJson,
  postJson,
  redirectIfProfileIncomplete,
  type SessionUser,
} from "../lib/api";
import { formatShortDate } from "../lib/format";
import { usePageSetup } from "../lib/tasteKit";
import {
  AdminConfirmDialog,
  AdminDepartmentDialog,
  AdminRejectPostDialog,
  AdminTagDialog,
  AdminUniversityDialog,
  type AdminDepartment,
  type AdminTag,
  type AdminUniversity,
  type ConfirmModalState,
} from "./AdminModals";

type AdminTab =
  | "approvals"
  | "reports"
  | "posts"
  | "users"
  | "catalog"
  | "tags";

type AdminMetrics = {
  totalUsers: number;
  verifiedStudents: number;
  totalReviews: number;
  publishedReviews: number;
  hiddenReviews: number;
  pendingReviews: number;
  pendingReports: number;
  totalUniversities: number;
  totalDepartments: number;
  totalTags: number;
};

type AdminReport = {
  reportId: string;
  postId: string;
  postContent: string;
  authorUniversityName: string;
  authorDepartmentName: string;
  reason: string;
  description?: string | null;
  reporterUsername: string;
  createdAt: string;
  status: string;
};

type AdminPost = {
  postId: string;
  title: string | null;
  content: string;
  createdAt: string;
  authorUsername: string;
  authorVerified: boolean;
  authorUniversityName: string;
  authorDepartmentName: string;
  sentiment: string;
  score: number;
  upvotes: number;
  downvotes: number;
  reportsCount: number;
  status: string;
  rejectionReason?: string | null;
};

type AdminUser = {
  userId: string;
  username: string | null;
  emailAddress: string;
  eduMailAddress?: string | null;
  universityName?: string | null;
  departmentName?: string | null;
  emailVerifiedAt?: string | null;
  isVerified: boolean;
  role: string;
  postCount: number;
};

type PagedResult<T> = {
  items: T[];
  page: number;
  totalPages: number;
  total: number;
  loading: boolean;
};

const LIMIT = 20;

const FILTER_INPUT_CLASS =
  "h-[40px] rounded-[var(--r-sm)] border border-[var(--line)] bg-white px-[var(--s-3)] font-sans text-[length:var(--t-small)] text-ink outline-none transition-[border-color,box-shadow] duration-150 focus:border-ink focus:shadow-[0_0_0_2px_rgba(35,35,35,0.1)]";

const TABLE_ACTION_CLASS =
  "inline-flex h-[30px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-[var(--r-sm)] border border-[var(--line)] bg-white px-[var(--s-2)] text-[12px] font-semibold text-ink transition-all duration-120 hover:border-ink hover:bg-surface";

const TABLE_ACTION_DANGER =
  "inline-flex h-[30px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-[var(--r-sm)] border border-[#fca5a5] bg-white px-[var(--s-2)] text-[12px] font-semibold text-[#b91c1c] transition-all duration-120 hover:border-[#ef4444] hover:bg-[#fee2e2]";

const TABLE_ACTION_SUCCESS =
  "inline-flex h-[30px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-[var(--r-sm)] border border-[#86efac] bg-white px-[var(--s-2)] text-[12px] font-semibold text-[#15803d] transition-all duration-120 hover:border-[#22c55e] hover:bg-[#dcfce7]";

const STATUS_PILL_BASE =
  "inline-flex items-center gap-1 whitespace-nowrap rounded-[var(--r-sm)] px-2 py-[3px] text-[12px] font-semibold uppercase tracking-[0.04em]";

function pillVariant(kind: string): string {
  if (
    kind === "published" ||
    kind === "verified" ||
    kind === "active" ||
    kind === "positive"
  ) {
    return `${STATUS_PILL_BASE} bg-[#dcfce7] text-[#15803d]`;
  }
  if (kind === "pending") {
    return `${STATUS_PILL_BASE} bg-[#fef3c7] text-[#b45309]`;
  }
  if (
    kind === "hidden" ||
    kind === "rejected" ||
    kind === "negative" ||
    kind === "actioned"
  ) {
    return `${STATUS_PILL_BASE} bg-[#fee2e2] text-[#b91c1c]`;
  }
  if (kind === "admin") {
    return `${STATUS_PILL_BASE} bg-[#e0e7ff] text-[#4338ca]`;
  }
  if (kind === "user") {
    return `${STATUS_PILL_BASE} bg-[#f3f3f3] text-[#686868]`;
  }
  return `${STATUS_PILL_BASE} bg-[#f3f4f6] text-[#4b5563]`;
}

export function AdminPage() {
  usePageSetup("UniOpinion: Admin Panel");

  const navigate = useNavigate();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authState, setAuthState] = useState<
    "checking" | "unauthorized" | "authorized"
  >("checking");
  const [unauthMessage, setUnauthMessage] = useState(
    "You must be signed in with an administrator account to view the UniOpinion control panel.",
  );

  const [activeTab, setActiveTab] = useState<AdminTab>("reports");
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);

  // Approvals state
  const [approvalsPage, setApprovalsPage] = useState(1);
  const [approvalsData, setApprovalsData] = useState<PagedResult<AdminPost>>({
    items: [],
    page: 1,
    totalPages: 1,
    total: 0,
    loading: true,
  });
  const [rejectModalPost, setRejectModalPost] = useState<{
    postId: string;
    title: string | null;
  } | null>(null);

  // Reports state
  const [reportStatusFilter, setReportStatusFilter] = useState("pending");
  const [reportsPage, setReportsPage] = useState(1);
  const [reportsData, setReportsData] = useState<PagedResult<AdminReport>>({
    items: [],
    page: 1,
    totalPages: 1,
    total: 0,
    loading: true,
  });

  // Posts state
  const [postSearchInput, setPostSearchInput] = useState("");
  const [postStatusInput, setPostStatusInput] = useState("");
  const [postSentimentInput, setPostSentimentInput] = useState("");
  const [postQuery, setPostQuery] = useState({
    page: 1,
    search: "",
    status: "",
    sentiment: "",
  });
  const [postsData, setPostsData] = useState<PagedResult<AdminPost>>({
    items: [],
    page: 1,
    totalPages: 1,
    total: 0,
    loading: true,
  });

  // Users state
  const [userSearchInput, setUserSearchInput] = useState("");
  const [userVerifiedInput, setUserVerifiedInput] = useState("");
  const [userRoleInput, setUserRoleInput] = useState("");
  const [userQuery, setUserQuery] = useState({
    page: 1,
    search: "",
    isVerified: "",
    role: "",
  });
  const [usersData, setUsersData] = useState<PagedResult<AdminUser>>({
    items: [],
    page: 1,
    totalPages: 1,
    total: 0,
    loading: true,
  });

  // Catalog + Tags state
  const [universities, setUniversities] = useState<AdminUniversity[]>([]);
  const [uniLoading, setUniLoading] = useState(true);
  const [uniError, setUniError] = useState("");

  const [departments, setDepartments] = useState<AdminDepartment[]>([]);
  const [deptLoading, setDeptLoading] = useState(true);
  const [deptError, setDeptError] = useState("");

  const [tags, setTags] = useState<AdminTag[]>([]);
  const [tagsLoading, setTagsLoading] = useState(true);

  // Modals + Toast
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(
    null,
  );
  const [uniModal, setUniModal] = useState<{
    open: boolean;
    item: AdminUniversity | null;
  }>({ open: false, item: null });
  const [deptModal, setDeptModal] = useState<{
    open: boolean;
    item: AdminDepartment | null;
  }>({ open: false, item: null });
  const [tagModal, setTagModal] = useState<{
    open: boolean;
    item: AdminTag | null;
  }>({ open: false, item: null });

  const [toast, setToast] = useState<{ message: string; isError: boolean } | null>(
    null,
  );
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadMetrics = useCallback(async () => {
    try {
      const data = await getJson<AdminMetrics>("/api/admin/metrics");
      setMetrics(data);
    } catch {
      // Keep previous metrics on background refresh failure
    }
  }, []);

  const loadApprovals = useCallback(
    async (page = approvalsPage) => {
      setApprovalsData((prev) => ({ ...prev, loading: true }));
      try {
        const data = await getJson<{
          posts?: AdminPost[];
          page: number;
          totalPages: number;
          total: number;
        }>(`/api/admin/posts?status=pending&page=${page}&limit=${LIMIT}`);
        setApprovalsData({
          items: Array.isArray(data.posts) ? data.posts : [],
          page: data.page ?? 1,
          totalPages: data.totalPages ?? 1,
          total: data.total ?? 0,
          loading: false,
        });
      } catch (err) {
        setApprovalsData((prev) => ({ ...prev, loading: false }));
        showToast(
          err instanceof Error ? err.message : "Could not load pending reviews.",
          true,
        );
      }
    },
    [approvalsPage, showToast],
  );

  const loadReports = useCallback(
    async (page = reportsPage, status = reportStatusFilter) => {
      setReportsData((prev) => ({ ...prev, loading: true }));
      try {
        const url = `/api/admin/reports?page=${page}&limit=${LIMIT}${
          status ? `&status=${encodeURIComponent(status)}` : ""
        }`;
        const data = await getJson<{
          reports?: AdminReport[];
          page: number;
          totalPages: number;
          total: number;
        }>(url);
        setReportsData({
          items: Array.isArray(data.reports) ? data.reports : [],
          page: data.page ?? 1,
          totalPages: data.totalPages ?? 1,
          total: data.total ?? 0,
          loading: false,
        });
      } catch (err) {
        setReportsData((prev) => ({ ...prev, loading: false }));
        showToast(
          err instanceof Error ? err.message : "Could not load reports.",
          true,
        );
      }
    },
    [reportStatusFilter, reportsPage, showToast],
  );

  const loadPosts = useCallback(
    async (query = postQuery) => {
      setPostsData((prev) => ({ ...prev, loading: true }));
      try {
        const params = new URLSearchParams({
          page: String(query.page),
          limit: String(LIMIT),
        });
        if (query.status) params.set("status", query.status);
        if (query.sentiment) params.set("sentiment", query.sentiment);
        if (query.search) params.set("search", query.search);

        const data = await getJson<{
          posts?: AdminPost[];
          page: number;
          totalPages: number;
          total: number;
        }>(`/api/admin/posts?${params.toString()}`);
        setPostsData({
          items: Array.isArray(data.posts) ? data.posts : [],
          page: data.page ?? 1,
          totalPages: data.totalPages ?? 1,
          total: data.total ?? 0,
          loading: false,
        });
      } catch (err) {
        setPostsData((prev) => ({ ...prev, loading: false }));
        showToast(
          err instanceof Error ? err.message : "Could not load reviews.",
          true,
        );
      }
    },
    [postQuery, showToast],
  );

  const loadUsers = useCallback(
    async (query = userQuery) => {
      setUsersData((prev) => ({ ...prev, loading: true }));
      try {
        const params = new URLSearchParams({
          page: String(query.page),
          limit: String(LIMIT),
        });
        if (query.search) params.set("search", query.search);
        if (query.isVerified !== "") params.set("isVerified", query.isVerified);
        if (query.role) params.set("role", query.role);

        const data = await getJson<{
          users?: AdminUser[];
          page: number;
          totalPages: number;
          total: number;
        }>(`/api/admin/users?${params.toString()}`);
        setUsersData({
          items: Array.isArray(data.users) ? data.users : [],
          page: data.page ?? 1,
          totalPages: data.totalPages ?? 1,
          total: data.total ?? 0,
          loading: false,
        });
      } catch (err) {
        setUsersData((prev) => ({ ...prev, loading: false }));
        showToast(
          err instanceof Error ? err.message : "Could not load users.",
          true,
        );
      }
    },
    [showToast, userQuery],
  );

  const loadUniversities = useCallback(async () => {
    setUniLoading(true);
    setUniError("");
    try {
      const data = await getJson<{ universities?: AdminUniversity[] }>(
        "/api/admin/universities",
      );
      setUniversities(
        Array.isArray(data.universities) ? data.universities : [],
      );
    } catch (err) {
      setUniError(
        err instanceof Error ? err.message : "Could not load universities.",
      );
    } finally {
      setUniLoading(false);
    }
  }, []);

  const loadDepartments = useCallback(async () => {
    setDeptLoading(true);
    setDeptError("");
    try {
      const data = await getJson<{ departments?: AdminDepartment[] }>(
        "/api/admin/departments",
      );
      setDepartments(Array.isArray(data.departments) ? data.departments : []);
    } catch (err) {
      setDeptError(
        err instanceof Error ? err.message : "Could not load departments.",
      );
    } finally {
      setDeptLoading(false);
    }
  }, []);

  const loadTags = useCallback(async () => {
    setTagsLoading(true);
    try {
      const data = await getJson<{ tags?: AdminTag[] }>("/api/admin/tags");
      setTags(Array.isArray(data.tags) ? data.tags : []);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not load review tags.",
        true,
      );
    } finally {
      setTagsLoading(false);
    }
  }, [showToast]);

  // Initial auth check
  useEffect(() => {
    let cancelled = false;

    void getCurrentUser()
      .then((current) => {
        if (cancelled) return;
        if (redirectIfProfileIncomplete(current)) return;
        setUser(current);

        if (!current) {
          setUnauthMessage(
            "Please sign in with an administrator account to access the UniOpinion control panel.",
          );
          setAuthState("unauthorized");
          return;
        }
        if (current.role !== "admin") {
          setUnauthMessage(
            `You are signed in as @${current.username}, but administrative privileges are required.`,
          );
          setAuthState("unauthorized");
          return;
        }
        setAuthState("authorized");
        void loadMetrics();
      })
      .catch(() => {
        if (cancelled) return;
        setUser(null);
        setUnauthMessage(
          "Please sign in with an administrator account to access the UniOpinion control panel.",
        );
        setAuthState("unauthorized");
      });

    return () => {
      cancelled = true;
    };
  }, [loadMetrics]);

  // Load active tab data whenever tab or pagination/filter query changes
  useEffect(() => {
    if (authState !== "authorized") return;
    if (activeTab === "approvals") {
      void loadApprovals(approvalsPage);
    }
  }, [activeTab, approvalsPage, authState, loadApprovals]);

  useEffect(() => {
    if (authState !== "authorized") return;
    if (activeTab === "reports") {
      void loadReports(reportsPage, reportStatusFilter);
    }
  }, [activeTab, authState, loadReports, reportStatusFilter, reportsPage]);

  useEffect(() => {
    if (authState !== "authorized") return;
    if (activeTab === "posts") {
      void loadPosts(postQuery);
    }
  }, [activeTab, authState, loadPosts, postQuery]);

  useEffect(() => {
    if (authState !== "authorized") return;
    if (activeTab === "users") {
      void loadUsers(userQuery);
    }
  }, [activeTab, authState, loadUsers, userQuery]);

  useEffect(() => {
    if (authState !== "authorized") return;
    if (activeTab === "catalog") {
      void Promise.all([loadUniversities(), loadDepartments()]);
    } else if (activeTab === "tags") {
      void loadTags();
    }
  }, [activeTab, authState, loadDepartments, loadTags, loadUniversities]);

  async function handleLogout(): Promise<void> {
    try {
      await logoutUser();
      navigate("/");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not sign out.",
        true,
      );
    }
  }

  function handleRefreshAll(): void {
    void loadMetrics();
    if (activeTab === "approvals") void loadApprovals(approvalsPage);
    void loadReports(reportsPage, reportStatusFilter);
    if (activeTab === "posts") void loadPosts(postQuery);
    if (activeTab === "users") void loadUsers(userQuery);
    if (activeTab === "catalog") {
      void loadUniversities();
      void loadDepartments();
    }
    if (activeTab === "tags") void loadTags();
    showToast("Dashboard refreshed");
  }

  // Moderation actions
  async function handleDismissReport(reportId: string) {
    try {
      await patchJson(`/api/admin/reports/${encodeURIComponent(reportId)}`, {
        status: "dismissed",
      });
      showToast("Report dismissed");
      void loadReports(reportsPage, reportStatusFilter);
      void loadMetrics();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not dismiss report.",
        true,
      );
    }
  }

  function handleHideReportedPost(reportId: string, postId: string) {
    setConfirmModal({
      title: "Hide Reported Review",
      message: "Are you sure you want to hide this review from public view?",
      onConfirm: async () => {
        try {
          await patchJson(
            `/api/admin/posts/${encodeURIComponent(postId)}/status`,
            { status: "hidden" },
          );
          await patchJson(
            `/api/admin/reports/${encodeURIComponent(reportId)}`,
            { status: "actioned" },
          );
          showToast("Review hidden and report actioned");
          void loadReports(reportsPage, reportStatusFilter);
          void loadMetrics();
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : "Could not hide review.",
            true,
          );
        }
      },
    });
  }

  function handleDeletePost(postId: string, source: "reports" | "posts") {
    setConfirmModal({
      title:
        source === "reports"
          ? "Permanently Delete Review"
          : "Delete Review Permanently",
      message:
        source === "reports"
          ? "This cannot be undone. All votes, tags, and reports for this review will be removed."
          : "Are you sure you want to permanently delete this review?",
      onConfirm: async () => {
        try {
          await deleteJson(`/api/admin/posts/${encodeURIComponent(postId)}`);
          showToast(
            source === "reports"
              ? "Review deleted permanently"
              : "Review deleted successfully",
          );
          if (source === "reports") {
            void loadReports(reportsPage, reportStatusFilter);
          } else {
            void loadPosts(postQuery);
          }
          void loadMetrics();
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : "Could not delete review.",
            true,
          );
        }
      },
    });
  }

  const refreshAfterApprovalAction = useCallback(() => {
    if (activeTab === "approvals") {
      if (approvalsData.items.length <= 1 && approvalsPage > 1) {
        setApprovalsPage((prev) => Math.max(1, prev - 1));
      } else {
        void loadApprovals(approvalsPage);
      }
    }
    if (activeTab === "posts") {
      void loadPosts(postQuery);
    }
    void loadMetrics();
  }, [
    activeTab,
    approvalsData.items.length,
    approvalsPage,
    loadApprovals,
    loadMetrics,
    loadPosts,
    postQuery,
  ]);

  async function handleApprovePost(postId: string) {
    try {
      await postJson(`/api/admin/posts/${encodeURIComponent(postId)}/approve`, {});
      showToast("Review approved and published");
      refreshAfterApprovalAction();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not approve review.",
        true,
      );
    }
  }

  async function handleTogglePostStatus(
    postId: string,
    targetStatus: "published" | "hidden",
  ) {
    try {
      await patchJson(`/api/admin/posts/${encodeURIComponent(postId)}/status`, {
        status: targetStatus,
      });
      showToast(`Review marked as ${targetStatus}`);
      void loadPosts(postQuery);
      void loadMetrics();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not update review status.",
        true,
      );
    }
  }

  async function handleToggleUserVerification(
    userId: string,
    isVerified: boolean,
  ) {
    try {
      const res = await patchJson<{ message?: string }>(
        `/api/admin/users/${encodeURIComponent(userId)}/verification`,
        { isVerified },
      );
      showToast(res.message || "User verification updated");
      void loadUsers(userQuery);
      void loadMetrics();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not update verification.",
        true,
      );
    }
  }

  function handleToggleUserRole(userId: string, newRole: "admin" | "user") {
    setConfirmModal({
      title:
        newRole === "admin" ? "Promote User to Admin" : "Demote Admin to User",
      message: `Are you sure you want to change this user's role to ${newRole}?`,
      onConfirm: async () => {
        try {
          const res = await patchJson<{ message?: string }>(
            `/api/admin/users/${encodeURIComponent(userId)}/role`,
            { role: newRole },
          );
          showToast(res.message || "User role updated");
          void loadUsers(userQuery);
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : "Could not update role.",
            true,
          );
        }
      },
    });
  }

  async function handleToggleTagActive(tag: AdminTag) {
    try {
      await patchJson(`/api/admin/tags/${encodeURIComponent(tag.tagId)}`, {
        isActive: !tag.isActive,
      });
      showToast(`Tag ${tag.isActive ? "deactivated" : "activated"}`);
      void loadTags();
      void loadMetrics();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not update tag.",
        true,
      );
    }
  }

  const pendingReviewsCount = metrics?.pendingReviews ?? 0;
  const pendingReportsCount = metrics?.pendingReports ?? 0;

  return (
    <>
      <Navbar
        skipHref="#admin-main"
        active="admin"
        user={user}
        showSessionActions
        onLogout={handleLogout}
      />

      <main
        id="admin-main"
        className="min-h-screen pt-[calc(var(--nav)+var(--s-6))] pb-16"
      >
        {/* Unauthorized Gate */}
        {authState === "unauthorized" ? (
          <section
            className="page-section"
            id="admin-unauth"
            aria-label="Administrator access required"
          >
            <div className="wrap">
              <div className="flex min-h-[60vh] items-center justify-center">
                <div className="w-full max-w-[480px] rounded-[var(--r-lg)] border border-[var(--line)] bg-surface p-[var(--s-8)] text-center">
                  <div className="mb-[var(--s-4)] text-[40px]" aria-hidden="true">
                    🔒
                  </div>
                  <h2 className="mb-[var(--s-2)] font-display text-[length:var(--t-h2)] tracking-[-0.03em]">
                    Administrator Access Required
                  </h2>
                  <p
                    id="unauth-message"
                    className="mb-[var(--s-6)] text-[length:var(--t-body)] leading-[1.5] text-muted"
                  >
                    {unauthMessage}
                  </p>
                  <div className="flex flex-col gap-[var(--s-3)]">
                    <Link className="btn btn--primary" to="/">
                      Sign in with Admin Account
                    </Link>
                    <Link className="btn btn--secondary" to="/posts">
                      Back to Reviews
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {/* Admin Workspace */}
        {authState === "authorized" ? (
          <div id="admin-workspace">
            {/* Hero & KPI Cards */}
            <section className="page-section mb-[var(--s-6)]">
              <div className="wrap">
                <div className="mb-[var(--s-6)] flex flex-wrap items-end justify-between gap-[var(--s-4)] max-md:flex-col max-md:items-start">
                  <div>
                    <p className="mb-[var(--s-1)] text-[12px] font-bold uppercase tracking-[0.08em] text-muted">
                      Operations &amp; Moderation
                    </p>
                    <h1 className="font-display text-[clamp(24px,4vw,36px)] font-bold leading-[1.15] tracking-[-0.04em]">
                      Admin Control Panel
                    </h1>
                  </div>
                  <div>
                    <button
                      type="button"
                      className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                      id="btn-refresh-all"
                      onClick={handleRefreshAll}
                    >
                      <span className="mr-1 inline-block">↺</span> Refresh Data
                    </button>
                  </div>
                </div>

                {/* KPI Grid */}
                <div
                  className="gap-[var(--s-4)] [display:grid] grid-cols-[repeat(auto-fit,minmax(200px,1fr))]"
                  id="kpi-grid"
                  aria-label="System Metrics"
                >
                  <div className="flex flex-col gap-[var(--s-1)] rounded-[var(--r-md)] border border-[var(--line)] bg-white p-[var(--s-5)] shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">
                      Total Users
                    </span>
                    <span
                      className="font-display text-[clamp(24px,3vw,32px)] font-bold leading-[1.2] tracking-[-0.03em] text-ink"
                      id="kpi-total-users"
                    >
                      {metrics ? metrics.totalUsers.toLocaleString() : "-"}
                    </span>
                    <span
                      className="text-[length:var(--t-small)] text-muted"
                      id="kpi-verified-sub"
                    >
                      {metrics
                        ? `${metrics.verifiedStudents.toLocaleString()} verified students`
                        : "- verified students"}
                    </span>
                  </div>

                  <div className="flex flex-col gap-[var(--s-1)] rounded-[var(--r-md)] border border-[var(--line)] bg-white p-[var(--s-5)] shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">
                      Total Reviews
                    </span>
                    <span
                      className="font-display text-[clamp(24px,3vw,32px)] font-bold leading-[1.2] tracking-[-0.03em] text-ink"
                      id="kpi-total-reviews"
                    >
                      {metrics ? metrics.totalReviews.toLocaleString() : "-"}
                    </span>
                    <span
                      className="text-[length:var(--t-small)] text-muted"
                      id="kpi-reviews-sub"
                    >
                      {metrics
                        ? `${metrics.publishedReviews.toLocaleString()} published, ${metrics.hiddenReviews.toLocaleString()} hidden`
                        : "- published"}
                    </span>
                  </div>

                  <div
                    className={`flex flex-col gap-[var(--s-1)] rounded-[var(--r-md)] border p-[var(--s-5)] shadow-[0_1px_3px_rgba(0,0,0,0.02)] ${
                      pendingReportsCount > 0
                        ? "border-[#fca5a5] bg-[#fef2f2]"
                        : "border-[var(--line)] bg-white"
                    }`}
                    id="kpi-reports-card"
                  >
                    <span className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">
                      Pending Reports
                    </span>
                    <span
                      className={`font-display text-[clamp(24px,3vw,32px)] font-bold leading-[1.2] tracking-[-0.03em] ${
                        pendingReportsCount > 0
                          ? "text-[#b91c1c]"
                          : "text-ink"
                      }`}
                      id="kpi-pending-reports"
                    >
                      {metrics ? metrics.pendingReports.toLocaleString() : "-"}
                    </span>
                    <span className="text-[length:var(--t-small)] text-muted">
                      Needs review
                    </span>
                  </div>

                  <div
                    className={`flex flex-col gap-[var(--s-1)] rounded-[var(--r-md)] border p-[var(--s-5)] shadow-[0_1px_3px_rgba(0,0,0,0.02)] ${
                      pendingReviewsCount > 0
                        ? "border-[#fcd34d] bg-[#fffbeb]"
                        : "border-[var(--line)] bg-white"
                    }`}
                    id="kpi-approvals-card"
                  >
                    <span className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">
                      Pending Approvals
                    </span>
                    <span
                      className={`font-display text-[clamp(24px,3vw,32px)] font-bold leading-[1.2] tracking-[-0.03em] ${
                        pendingReviewsCount > 0
                          ? "text-[#b45309]"
                          : "text-ink"
                      }`}
                      id="kpi-pending-approvals"
                    >
                      {metrics ? metrics.pendingReviews.toLocaleString() : "-"}
                    </span>
                    <span className="text-[length:var(--t-small)] text-muted">
                      Awaiting moderation
                    </span>
                  </div>

                  <div className="flex flex-col gap-[var(--s-1)] rounded-[var(--r-md)] border border-[var(--line)] bg-white p-[var(--s-5)] shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">
                      Academic Catalog
                    </span>
                    <span
                      className="font-display text-[clamp(24px,3vw,32px)] font-bold leading-[1.2] tracking-[-0.03em] text-ink"
                      id="kpi-universities"
                    >
                      {metrics
                        ? metrics.totalUniversities.toLocaleString()
                        : "-"}
                    </span>
                    <span
                      className="text-[length:var(--t-small)] text-muted"
                      id="kpi-catalog-sub"
                    >
                      {metrics
                        ? `${metrics.totalDepartments.toLocaleString()} departments`
                        : "- departments"}
                    </span>
                  </div>

                  <div className="flex flex-col gap-[var(--s-1)] rounded-[var(--r-md)] border border-[var(--line)] bg-white p-[var(--s-5)] shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">
                      Active Tags
                    </span>
                    <span
                      className="font-display text-[clamp(24px,3vw,32px)] font-bold leading-[1.2] tracking-[-0.03em] text-ink"
                      id="kpi-tags"
                    >
                      {metrics ? metrics.totalTags.toLocaleString() : "-"}
                    </span>
                    <span className="text-[length:var(--t-small)] text-muted">
                      Review topics
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Navigation Tabs */}
            <section className="page-section mb-[var(--s-6)] border-b border-[var(--line)] bg-white">
              <div className="wrap">
                <div
                  className="flex gap-[var(--s-2)] overflow-x-auto py-[var(--s-1)]"
                  role="tablist"
                  aria-label="Admin Navigation Tabs"
                >
                  {(
                    [
                      ["approvals", "Approvals"],
                      ["reports", "Reports Queue"],
                      ["posts", "Reviews & Posts"],
                      ["users", "Students & Users"],
                      ["catalog", "Universities & Departments"],
                      ["tags", "Review Tags"],
                    ] as [AdminTab, string][]
                  ).map(([tabKey, label]) => {
                    const isActive = activeTab === tabKey;
                    return (
                      <button
                        key={tabKey}
                        type="button"
                        role="tab"
                        id={`tab-btn-${tabKey}`}
                        aria-selected={isActive}
                        aria-controls={`panel-${tabKey}`}
                        onClick={() => setActiveTab(tabKey)}
                        className={`inline-flex cursor-pointer items-center gap-[var(--s-2)] whitespace-nowrap border-0 border-b-2 bg-transparent px-[var(--s-4)] py-[var(--s-3)] font-sans text-[length:var(--t-small)] font-semibold transition-all duration-150 hover:rounded-t-[var(--r-sm)] hover:bg-surface hover:text-ink ${
                          isActive
                            ? "border-b-ink text-ink"
                            : "border-b-transparent text-muted"
                        }`}
                      >
                        {label}
                        {tabKey === "approvals" ? (
                          <span
                            id="approvals-tab-badge"
                            data-count={pendingReviewsCount}
                            className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                              pendingReviewsCount > 0
                                ? "bg-[#d97706] text-white"
                                : "bg-[var(--line)] text-muted"
                            }`}
                          >
                            {pendingReviewsCount}
                          </span>
                        ) : null}
                        {tabKey === "reports" ? (
                          <span
                            id="reports-tab-badge"
                            data-count={pendingReportsCount}
                            className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${
                              pendingReportsCount > 0
                                ? "bg-[#ef4444] text-white"
                                : "bg-[var(--line)] text-muted"
                            }`}
                          >
                            {pendingReportsCount}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Tab Panels */}
            <div className="wrap">
              {/* 0. Pending Approvals Queue */}
              {activeTab === "approvals" ? (
                <section
                  id="panel-approvals"
                  role="tabpanel"
                  aria-labelledby="tab-btn-approvals"
                >
                  <div className="mb-[var(--s-5)] flex flex-wrap items-start justify-between gap-[var(--s-4)] max-md:flex-col max-md:items-stretch">
                    <div>
                      <h2 className="mb-[var(--s-1)] font-display text-[length:var(--t-h2)] font-bold tracking-[-0.03em]">
                        Pending Post Approvals
                      </h2>
                      <p className="text-[length:var(--t-body)] text-muted">
                        Review newly submitted posts oldest first before they
                        appear in the public feed.
                      </p>
                    </div>
                  </div>

                  {approvalsData.loading ? (
                    <div className="rounded-[var(--r-md)] border border-[var(--line)] bg-white p-[var(--s-8)] text-center text-[length:var(--t-body)] text-muted">
                      Loading pending reviews...
                    </div>
                  ) : approvalsData.items.length === 0 ? (
                    <div className="rounded-[var(--r-md)] border border-[var(--line)] bg-white p-[var(--s-8)] text-center text-[length:var(--t-body)] text-muted">
                      No reviews are waiting for approval.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-[var(--s-4)]">
                      {approvalsData.items.map((post) => (
                        <article
                          key={post.postId}
                          id={`approval-post-${post.postId}`}
                          className="flex min-w-0 flex-col gap-[var(--s-3)] overflow-hidden rounded-[var(--r-md)] border border-[var(--line)] bg-white p-[var(--s-5)] shadow-[0_1px_3px_rgba(0,0,0,0.02)]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-[var(--s-2)]">
                            <div className="flex flex-wrap items-center gap-[var(--s-2)]">
                              <strong className="font-semibold text-ink">
                                @{post.authorUsername || "student"}{" "}
                                {post.authorVerified ? "✓" : ""}
                              </strong>
                              <span className="text-[12px] text-muted">
                                {post.authorUniversityName} ·{" "}
                                {post.authorDepartmentName}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-[var(--s-2)]">
                              <span className={pillVariant(post.sentiment)}>
                                {post.sentiment}
                              </span>
                              <span className="text-[12px] text-muted">
                                Submitted {formatShortDate(post.createdAt)}
                              </span>
                            </div>
                          </div>

                          <div className="flex min-w-0 flex-col gap-1.5">
                            {post.title ? (
                              <h3 className="break-words [overflow-wrap:anywhere] font-display text-[18px] font-semibold tracking-[-0.02em] text-ink">
                                {post.title}
                              </h3>
                            ) : null}
                            <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-[length:var(--t-body)] leading-[1.6] text-ink">
                              {post.content}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-[var(--s-2)] border-t border-[var(--line)] pt-[var(--s-3)]">
                            <button
                              type="button"
                              className={TABLE_ACTION_SUCCESS}
                              onClick={() => {
                                void handleApprovePost(post.postId);
                              }}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className={TABLE_ACTION_DANGER}
                              onClick={() =>
                                setRejectModalPost({
                                  postId: post.postId,
                                  title: post.title,
                                })
                              }
                            >
                              Reject
                            </button>
                          </div>
                        </article>
                      ))}

                      <div className="flex items-center justify-between rounded-[var(--r-md)] border border-[var(--line)] bg-white px-[var(--s-4)] py-[var(--s-3)]">
                        <button
                          type="button"
                          className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                          disabled={approvalsData.page <= 1}
                          onClick={() =>
                            setApprovalsPage((p) => Math.max(1, p - 1))
                          }
                        >
                          Previous
                        </button>
                        <span className="text-[length:var(--t-small)] text-muted">
                          Page {approvalsData.page} of {approvalsData.totalPages}{" "}
                          ({approvalsData.total} pending)
                        </span>
                        <button
                          type="button"
                          className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                          disabled={
                            approvalsData.page >= approvalsData.totalPages
                          }
                          onClick={() => setApprovalsPage((p) => p + 1)}
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              ) : null}

              {/* 1. Reports Queue */}
              {activeTab === "reports" ? (
                <section
                  id="panel-reports"
                  role="tabpanel"
                  aria-labelledby="tab-btn-reports"
                >
                  <div className="mb-[var(--s-5)] flex flex-wrap items-start justify-between gap-[var(--s-4)] max-md:flex-col max-md:items-stretch">
                    <div>
                      <h2 className="mb-[var(--s-1)] font-display text-[length:var(--t-h2)] font-bold tracking-[-0.03em]">
                        Moderation Reports Queue
                      </h2>
                      <p className="text-[length:var(--t-body)] text-muted">
                        Review community reports and moderate flagged student
                        reviews.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-[var(--s-2)] max-md:w-full">
                      <label htmlFor="reports-status-filter" className="sr-only">
                        Filter by Status
                      </label>
                      <select
                        id="reports-status-filter"
                        className={FILTER_INPUT_CLASS}
                        value={reportStatusFilter}
                        onChange={(event) => {
                          setReportStatusFilter(event.target.value);
                          setReportsPage(1);
                        }}
                      >
                        <option value="">All Statuses</option>
                        <option value="pending">Pending Only</option>
                        <option value="actioned">Actioned</option>
                        <option value="dismissed">Dismissed</option>
                        <option value="reviewed">Reviewed</option>
                      </select>
                      <button
                        type="button"
                        className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                        id="btn-refresh-reports"
                        onClick={() => {
                          void loadReports(reportsPage, reportStatusFilter);
                        }}
                      >
                        Refresh
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-[var(--r-md)] border border-[var(--line)] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                    {reportsData.loading ? (
                      <div className="p-[var(--s-8)] text-center text-[length:var(--t-body)] text-muted">
                        Loading reports queue...
                      </div>
                    ) : reportsData.items.length === 0 ? (
                      <div className="p-[var(--s-8)] text-center text-[length:var(--t-body)] text-muted">
                        <p>No reports found matching your current filter.</p>
                      </div>
                    ) : (
                      <table className="w-full border-collapse text-left text-[length:var(--t-small)]">
                        <thead>
                          <tr>
                            {[
                              "Reported Content",
                              "Reason & Details",
                              "Reporter",
                              "Reported Date",
                              "Status",
                              "Actions",
                            ].map((heading) => (
                              <th
                                key={heading}
                                className="whitespace-nowrap border-b border-[var(--line)] bg-surface px-[var(--s-4)] py-[var(--s-3)] text-[12px] font-semibold uppercase tracking-[0.05em] text-muted"
                              >
                                {heading}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {reportsData.items.map((report) => (
                            <tr
                              key={report.reportId}
                              className="border-b border-[var(--line)] last:border-b-0 hover:bg-[#f3f3f3]/50"
                            >
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle text-ink">
                                <div
                                  className="line-clamp-2 max-w-[320px] text-[length:var(--t-small)] leading-[1.4]"
                                  title={report.postContent}
                                >
                                  {report.postContent}
                                </div>
                                <div className="mt-1 text-[12px] text-muted">
                                  {report.authorUniversityName} ·{" "}
                                  {report.authorDepartmentName}
                                </div>
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle text-ink">
                                <strong>{report.reason}</strong>
                                {report.description ? (
                                  <p className="mt-0.5 text-[12px] text-muted">
                                    {report.description}
                                  </p>
                                ) : null}
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle font-medium text-ink">
                                @{report.reporterUsername}
                              </td>
                              <td className="whitespace-nowrap px-[var(--s-4)] py-[var(--s-3)] align-middle text-muted">
                                {formatShortDate(report.createdAt)}
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <span className={pillVariant(report.status)}>
                                  {report.status}
                                </span>
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <div className="flex flex-wrap items-center gap-[var(--s-2)]">
                                  {report.status === "pending" ? (
                                    <>
                                      <button
                                        type="button"
                                        className={TABLE_ACTION_CLASS}
                                        onClick={() => {
                                          void handleDismissReport(
                                            report.reportId,
                                          );
                                        }}
                                      >
                                        Dismiss
                                      </button>
                                      <button
                                        type="button"
                                        className={TABLE_ACTION_DANGER}
                                        onClick={() =>
                                          handleHideReportedPost(
                                            report.reportId,
                                            report.postId,
                                          )
                                        }
                                      >
                                        Hide Review
                                      </button>
                                      <button
                                        type="button"
                                        className={TABLE_ACTION_DANGER}
                                        onClick={() =>
                                          handleDeletePost(
                                            report.postId,
                                            "reports",
                                          )
                                        }
                                      >
                                        Delete
                                      </button>
                                    </>
                                  ) : (
                                    <span className="text-[12px] text-muted">
                                      Resolved
                                    </span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {!reportsData.loading && reportsData.items.length > 0 ? (
                    <div className="flex items-center justify-between rounded-b-[var(--r-md)] border-t border-[var(--line)] bg-white px-[var(--s-4)] py-[var(--s-3)]">
                      <button
                        type="button"
                        className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                        disabled={reportsData.page <= 1}
                        onClick={() => setReportsPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </button>
                      <span className="text-[length:var(--t-small)] text-muted">
                        Page {reportsData.page} of {reportsData.totalPages} (
                        {reportsData.total} reports)
                      </span>
                      <button
                        type="button"
                        className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                        disabled={reportsData.page >= reportsData.totalPages}
                        onClick={() => setReportsPage((p) => p + 1)}
                      >
                        Next
                      </button>
                    </div>
                  ) : null}
                </section>
              ) : null}

              {/* 2. Reviews & Posts Directory */}
              {activeTab === "posts" ? (
                <section
                  id="panel-posts"
                  role="tabpanel"
                  aria-labelledby="tab-btn-posts"
                >
                  <div className="mb-[var(--s-5)] flex flex-wrap items-start justify-between gap-[var(--s-4)] max-md:flex-col max-md:items-stretch">
                    <div>
                      <h2 className="mb-[var(--s-1)] font-display text-[length:var(--t-h2)] font-bold tracking-[-0.03em]">
                        Reviews &amp; Posts Directory
                      </h2>
                      <p className="text-[length:var(--t-body)] text-muted">
                        Search, inspect, and moderate all student reviews across
                        all universities.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-[var(--s-2)] max-md:w-full">
                      <input
                        type="search"
                        id="posts-search-input"
                        className={`${FILTER_INPUT_CLASS} min-w-[220px] max-md:w-full`}
                        placeholder="Search review content..."
                        aria-label="Search reviews"
                        value={postSearchInput}
                        onChange={(event) =>
                          setPostSearchInput(event.target.value)
                        }
                      />
                      <select
                        id="posts-status-filter"
                        className={FILTER_INPUT_CLASS}
                        value={postStatusInput}
                        onChange={(event) =>
                          setPostStatusInput(event.target.value)
                        }
                      >
                        <option value="">All Statuses</option>
                        <option value="pending">Pending</option>
                        <option value="published">Published</option>
                        <option value="rejected">Rejected</option>
                        <option value="hidden">Hidden</option>
                      </select>
                      <select
                        id="posts-sentiment-filter"
                        className={FILTER_INPUT_CLASS}
                        value={postSentimentInput}
                        onChange={(event) =>
                          setPostSentimentInput(event.target.value)
                        }
                      >
                        <option value="">All Sentiments</option>
                        <option value="positive">Positive</option>
                        <option value="neutral">Neutral</option>
                        <option value="negative">Negative</option>
                      </select>
                      <button
                        type="button"
                        className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                        id="btn-filter-posts"
                        onClick={() =>
                          setPostQuery({
                            page: 1,
                            search: postSearchInput.trim(),
                            status: postStatusInput,
                            sentiment: postSentimentInput,
                          })
                        }
                      >
                        Filter
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-[var(--r-md)] border border-[var(--line)] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                    {postsData.loading ? (
                      <div className="p-[var(--s-8)] text-center text-[length:var(--t-body)] text-muted">
                        Loading reviews...
                      </div>
                    ) : postsData.items.length === 0 ? (
                      <div className="p-[var(--s-8)] text-center text-[length:var(--t-body)] text-muted">
                        <p>No reviews match the specified criteria.</p>
                      </div>
                    ) : (
                      <table className="w-full border-collapse text-left text-[length:var(--t-small)]">
                        <thead>
                          <tr>
                            {[
                              "Review Content",
                              "Author & Affiliation",
                              "Sentiment",
                              "Score / Votes",
                              "Reports",
                              "Status",
                              "Actions",
                            ].map((heading) => (
                              <th
                                key={heading}
                                className="whitespace-nowrap border-b border-[var(--line)] bg-surface px-[var(--s-4)] py-[var(--s-3)] text-[12px] font-semibold uppercase tracking-[0.05em] text-muted"
                              >
                                {heading}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {postsData.items.map((post) => (
                            <tr
                              key={post.postId}
                              className="border-b border-[var(--line)] last:border-b-0 hover:bg-[#f3f3f3]/50"
                            >
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle text-ink">
                                <div
                                  className="line-clamp-2 max-w-[320px] text-[length:var(--t-small)] leading-[1.4]"
                                  title={post.content}
                                >
                                  {post.content}
                                </div>
                                <span className="text-[11px] text-muted">
                                  {formatShortDate(post.createdAt)}
                                </span>
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <div className="flex flex-col gap-0.5">
                                  <strong className="font-semibold text-ink">
                                    @{post.authorUsername}{" "}
                                    {post.authorVerified ? "✓" : ""}
                                  </strong>
                                  <span className="text-[12px] text-muted">
                                    {post.authorUniversityName} ·{" "}
                                    {post.authorDepartmentName}
                                  </span>
                                </div>
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <span className={pillVariant(post.sentiment)}>
                                  {post.sentiment}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <strong>
                                  {post.score > 0
                                    ? `+${post.score}`
                                    : post.score}
                                </strong>{" "}
                                <span className="text-[11px] text-muted">
                                  ({post.upvotes}↑ / {post.downvotes}↓)
                                </span>
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                {post.reportsCount > 0 ? (
                                  <span className={pillVariant("hidden")}>
                                    {post.reportsCount} reported
                                  </span>
                                ) : (
                                  <span className="text-muted">0</span>
                                )}
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <span className={pillVariant(post.status)}>
                                  {post.status}
                                </span>
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <div className="flex flex-wrap items-center gap-[var(--s-2)]">
                                  {post.status === "published" ? (
                                    <button
                                      type="button"
                                      className={TABLE_ACTION_CLASS}
                                      onClick={() => {
                                        void handleTogglePostStatus(
                                          post.postId,
                                          "hidden",
                                        );
                                      }}
                                    >
                                      Hide
                                    </button>
                                  ) : post.status === "hidden" ? (
                                    <button
                                      type="button"
                                      className={TABLE_ACTION_SUCCESS}
                                      onClick={() => {
                                        void handleTogglePostStatus(
                                          post.postId,
                                          "published",
                                        );
                                      }}
                                    >
                                      Publish
                                    </button>
                                  ) : post.status === "pending" ? (
                                    <>
                                      <button
                                        type="button"
                                        className={TABLE_ACTION_SUCCESS}
                                        onClick={() => {
                                          void handleApprovePost(post.postId);
                                        }}
                                      >
                                        Approve
                                      </button>
                                      <button
                                        type="button"
                                        className={TABLE_ACTION_DANGER}
                                        onClick={() =>
                                          setRejectModalPost({
                                            postId: post.postId,
                                            title: post.title,
                                          })
                                        }
                                      >
                                        Reject
                                      </button>
                                    </>
                                  ) : null}
                                  <button
                                    type="button"
                                    className={TABLE_ACTION_DANGER}
                                    onClick={() =>
                                      handleDeletePost(post.postId, "posts")
                                    }
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {!postsData.loading && postsData.items.length > 0 ? (
                    <div className="flex items-center justify-between rounded-b-[var(--r-md)] border-t border-[var(--line)] bg-white px-[var(--s-4)] py-[var(--s-3)]">
                      <button
                        type="button"
                        className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                        disabled={postsData.page <= 1}
                        onClick={() =>
                          setPostQuery((q) => ({
                            ...q,
                            page: Math.max(1, q.page - 1),
                          }))
                        }
                      >
                        Previous
                      </button>
                      <span className="text-[length:var(--t-small)] text-muted">
                        Page {postsData.page} of {postsData.totalPages} (
                        {postsData.total} reviews)
                      </span>
                      <button
                        type="button"
                        className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                        disabled={postsData.page >= postsData.totalPages}
                        onClick={() =>
                          setPostQuery((q) => ({ ...q, page: q.page + 1 }))
                        }
                      >
                        Next
                      </button>
                    </div>
                  ) : null}
                </section>
              ) : null}

              {/* 3. Students & User Management */}
              {activeTab === "users" ? (
                <section
                  id="panel-users"
                  role="tabpanel"
                  aria-labelledby="tab-btn-users"
                >
                  <div className="mb-[var(--s-5)] flex flex-wrap items-start justify-between gap-[var(--s-4)] max-md:flex-col max-md:items-stretch">
                    <div>
                      <h2 className="mb-[var(--s-1)] font-display text-[length:var(--t-h2)] font-bold tracking-[-0.03em]">
                        Students &amp; User Management
                      </h2>
                      <p className="text-[length:var(--t-body)] text-muted">
                        Verify student university affiliations, manage account
                        roles, and review registrations.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-[var(--s-2)] max-md:w-full">
                      <input
                        type="search"
                        id="users-search-input"
                        className={`${FILTER_INPUT_CLASS} min-w-[220px] max-md:w-full`}
                        placeholder="Search username or email..."
                        aria-label="Search users"
                        value={userSearchInput}
                        onChange={(event) =>
                          setUserSearchInput(event.target.value)
                        }
                      />
                      <select
                        id="users-verified-filter"
                        className={FILTER_INPUT_CLASS}
                        value={userVerifiedInput}
                        onChange={(event) =>
                          setUserVerifiedInput(event.target.value)
                        }
                      >
                        <option value="">All Affiliations</option>
                        <option value="true">University Verified Only</option>
                        <option value="false">
                          Unverified Affiliation Only
                        </option>
                      </select>
                      <select
                        id="users-role-filter"
                        className={FILTER_INPUT_CLASS}
                        value={userRoleInput}
                        onChange={(event) =>
                          setUserRoleInput(event.target.value)
                        }
                      >
                        <option value="">All Roles</option>
                        <option value="user">Students (User)</option>
                        <option value="admin">Administrators</option>
                      </select>
                      <button
                        type="button"
                        className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                        id="btn-filter-users"
                        onClick={() =>
                          setUserQuery({
                            page: 1,
                            search: userSearchInput.trim(),
                            isVerified: userVerifiedInput,
                            role: userRoleInput,
                          })
                        }
                      >
                        Search
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-[var(--r-md)] border border-[var(--line)] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                    {usersData.loading ? (
                      <div className="p-[var(--s-8)] text-center text-[length:var(--t-body)] text-muted">
                        Loading users...
                      </div>
                    ) : usersData.items.length === 0 ? (
                      <div className="p-[var(--s-8)] text-center text-[length:var(--t-body)] text-muted">
                        <p>No users found matching your search.</p>
                      </div>
                    ) : (
                      <table className="w-full border-collapse text-left text-[length:var(--t-small)]">
                        <thead>
                          <tr>
                            {[
                              "User & Email",
                              "University & Department",
                              "Email Verified",
                              "University Affiliation",
                              "Role",
                              "Reviews",
                              "Actions",
                            ].map((heading) => (
                              <th
                                key={heading}
                                className="whitespace-nowrap border-b border-[var(--line)] bg-surface px-[var(--s-4)] py-[var(--s-3)] text-[12px] font-semibold uppercase tracking-[0.05em] text-muted"
                              >
                                {heading}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {usersData.items.map((account) => (
                            <tr
                              key={account.userId}
                              className="border-b border-[var(--line)] last:border-b-0 hover:bg-[#f3f3f3]/50"
                            >
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <div className="flex flex-col gap-0.5">
                                  <strong className="font-semibold text-ink">
                                    {account.username
                                      ? `@${account.username}`
                                      : "Pending profile"}
                                  </strong>
                                  <span className="text-[12px] text-muted">
                                    {account.emailAddress}
                                  </span>
                                  {account.eduMailAddress ? (
                                    <span className="text-[12px] text-[#0284c7]">
                                      {account.eduMailAddress}
                                    </span>
                                  ) : null}
                                </div>
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <div className="flex flex-col gap-0.5">
                                  <span>
                                    {account.universityName || "Not selected"}
                                  </span>
                                  <span className="text-[12px] text-muted">
                                    {account.departmentName || "—"}
                                  </span>
                                </div>
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                {account.emailVerifiedAt ? (
                                  <span className={pillVariant("positive")}>
                                    Verified
                                  </span>
                                ) : (
                                  <span className={pillVariant("neutral")}>
                                    Pending
                                  </span>
                                )}
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                {account.isVerified ? (
                                  <span className={pillVariant("verified")}>
                                    Affiliation Verified
                                  </span>
                                ) : (
                                  <span className={pillVariant("neutral")}>
                                    Unverified
                                  </span>
                                )}
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <span className={pillVariant(account.role)}>
                                  {account.role}
                                </span>
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] text-center align-middle">
                                {account.postCount}
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <div className="flex flex-wrap items-center gap-[var(--s-2)]">
                                  {account.isVerified ? (
                                    <button
                                      type="button"
                                      className={TABLE_ACTION_CLASS}
                                      onClick={() => {
                                        void handleToggleUserVerification(
                                          account.userId,
                                          false,
                                        );
                                      }}
                                    >
                                      Unverify
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className={TABLE_ACTION_SUCCESS}
                                      onClick={() => {
                                        void handleToggleUserVerification(
                                          account.userId,
                                          true,
                                        );
                                      }}
                                    >
                                      Verify Affiliation
                                    </button>
                                  )}

                                  {account.userId !== user?.userId ? (
                                    account.role === "admin" ? (
                                      <button
                                        type="button"
                                        className={TABLE_ACTION_DANGER}
                                        onClick={() =>
                                          handleToggleUserRole(
                                            account.userId,
                                            "user",
                                          )
                                        }
                                      >
                                        Demote
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className={TABLE_ACTION_CLASS}
                                        onClick={() =>
                                          handleToggleUserRole(
                                            account.userId,
                                            "admin",
                                          )
                                        }
                                      >
                                        Make Admin
                                      </button>
                                    )
                                  ) : (
                                    <span className="text-[11px] text-muted">
                                      (You)
                                    </span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {!usersData.loading && usersData.items.length > 0 ? (
                    <div className="flex items-center justify-between rounded-b-[var(--r-md)] border-t border-[var(--line)] bg-white px-[var(--s-4)] py-[var(--s-3)]">
                      <button
                        type="button"
                        className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                        disabled={usersData.page <= 1}
                        onClick={() =>
                          setUserQuery((q) => ({
                            ...q,
                            page: Math.max(1, q.page - 1),
                          }))
                        }
                      >
                        Previous
                      </button>
                      <span className="text-[length:var(--t-small)] text-muted">
                        Page {usersData.page} of {usersData.totalPages} (
                        {usersData.total} users)
                      </span>
                      <button
                        type="button"
                        className="btn btn--secondary h-[44px] px-[var(--s-3)] text-[13px]"
                        disabled={usersData.page >= usersData.totalPages}
                        onClick={() =>
                          setUserQuery((q) => ({ ...q, page: q.page + 1 }))
                        }
                      >
                        Next
                      </button>
                    </div>
                  ) : null}
                </section>
              ) : null}

              {/* 4. Academic Catalog */}
              {activeTab === "catalog" ? (
                <section
                  id="panel-catalog"
                  role="tabpanel"
                  aria-labelledby="tab-btn-catalog"
                >
                  <div className="gap-[var(--s-6)] [display:grid] grid-cols-[repeat(auto-fit,minmax(320px,1fr))] max-md:grid-cols-1">
                    {/* Universities */}
                    <div className="flex flex-col">
                      <div className="mb-[var(--s-5)] flex flex-wrap items-start justify-between gap-[var(--s-4)]">
                        <div>
                          <h2 className="mb-[var(--s-1)] font-display text-[length:var(--t-h2)] font-bold tracking-[-0.03em]">
                            Universities
                          </h2>
                          <p className="text-[length:var(--t-body)] text-muted">
                            Institutions available for student reviews.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="btn btn--primary h-[44px] px-[var(--s-3)] text-[13px]"
                          id="btn-add-university"
                          onClick={() =>
                            setUniModal({ open: true, item: null })
                          }
                        >
                          + Add University
                        </button>
                      </div>

                      <div
                        className="flex max-h-[560px] flex-col gap-[var(--s-2)] overflow-y-auto rounded-[var(--r-md)] border border-[var(--line)] bg-white p-[var(--s-2)]"
                        id="universities-list"
                      >
                        {uniLoading ? (
                          <div className="p-[var(--s-8)] text-center text-[length:var(--t-body)] text-muted">
                            Loading universities...
                          </div>
                        ) : uniError ? (
                          <p className="rounded-[var(--r-sm)] bg-[#fee2e2] px-[var(--s-3)] py-[var(--s-2)] text-[length:var(--t-small)] text-[#b91c1c]">
                            {uniError}
                          </p>
                        ) : universities.length === 0 ? (
                          <p className="p-[var(--s-8)] text-center text-[length:var(--t-body)] text-muted">
                            No universities configured.
                          </p>
                        ) : (
                          universities.map((uni) => {
                            const domainsText =
                              Array.isArray(uni.eduMailDomains) &&
                              uni.eduMailDomains.length > 0
                                ? uni.eduMailDomains
                                    .map((d) => `@${d}`)
                                    .join(", ")
                                : "No mail domain";
                            return (
                              <div
                                key={uni.universityId}
                                className="flex items-center justify-between gap-[var(--s-3)] rounded-[var(--r-sm)] border border-[var(--line)] bg-bg p-[var(--s-3)]"
                              >
                                <div>
                                  <h4 className="mb-0.5 flex flex-wrap items-center gap-1.5 text-[length:var(--t-body)] font-semibold">
                                    <span>{uni.name}</span>
                                    <span
                                      className={pillVariant(
                                        uni.isActive === false
                                          ? "neutral"
                                          : "active",
                                      )}
                                    >
                                      {uni.isActive === false
                                        ? "Inactive"
                                        : "Active"}
                                    </span>
                                  </h4>
                                  <p className="text-[12px] text-muted">
                                    <strong>{uni.shortName}</strong> ·{" "}
                                    {uni.universityType || "Public"} ·{" "}
                                    {domainsText} · {uni.departmentsCount ?? 0}{" "}
                                    active departments
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  className={TABLE_ACTION_CLASS}
                                  onClick={() =>
                                    setUniModal({ open: true, item: uni })
                                  }
                                >
                                  Edit
                                </button>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>

                    {/* Departments */}
                    <div className="flex flex-col">
                      <div className="mb-[var(--s-5)] flex flex-wrap items-start justify-between gap-[var(--s-4)]">
                        <div>
                          <h2 className="mb-[var(--s-1)] font-display text-[length:var(--t-h2)] font-bold tracking-[-0.03em]">
                            Departments
                          </h2>
                          <p className="text-[length:var(--t-body)] text-muted">
                            Academic faculties and departments.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="btn btn--primary h-[44px] px-[var(--s-3)] text-[13px]"
                          id="btn-add-department"
                          onClick={() =>
                            setDeptModal({ open: true, item: null })
                          }
                        >
                          + Add Department
                        </button>
                      </div>

                      <div
                        className="flex max-h-[560px] flex-col gap-[var(--s-2)] overflow-y-auto rounded-[var(--r-md)] border border-[var(--line)] bg-white p-[var(--s-2)]"
                        id="departments-list"
                      >
                        {deptLoading ? (
                          <div className="p-[var(--s-8)] text-center text-[length:var(--t-body)] text-muted">
                            Loading departments...
                          </div>
                        ) : deptError ? (
                          <p className="rounded-[var(--r-sm)] bg-[#fee2e2] px-[var(--s-3)] py-[var(--s-2)] text-[length:var(--t-small)] text-[#b91c1c]">
                            {deptError}
                          </p>
                        ) : departments.length === 0 ? (
                          <p className="p-[var(--s-8)] text-center text-[length:var(--t-body)] text-muted">
                            No departments configured.
                          </p>
                        ) : (
                          departments.map((dept) => (
                            <div
                              key={dept.departmentId}
                              className="flex items-center justify-between gap-[var(--s-3)] rounded-[var(--r-sm)] border border-[var(--line)] bg-bg p-[var(--s-3)]"
                            >
                              <div>
                                <h4 className="mb-0.5 flex flex-wrap items-center gap-1.5 text-[length:var(--t-body)] font-semibold">
                                  <span>{dept.name}</span>
                                  <span
                                    className={pillVariant(
                                      dept.isActive === false
                                        ? "neutral"
                                        : "active",
                                    )}
                                  >
                                    {dept.isActive === false
                                      ? "Inactive"
                                      : "Active"}
                                  </span>
                                </h4>
                                <p className="text-[12px] text-muted">
                                  Abbreviation:{" "}
                                  <strong>{dept.abbreviation}</strong> · Type:{" "}
                                  {dept.departmentType}
                                </p>
                              </div>
                              <button
                                type="button"
                                className={TABLE_ACTION_CLASS}
                                onClick={() =>
                                  setDeptModal({ open: true, item: dept })
                                }
                              >
                                Edit
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              ) : null}

              {/* 5. Review Tags */}
              {activeTab === "tags" ? (
                <section
                  id="panel-tags"
                  role="tabpanel"
                  aria-labelledby="tab-btn-tags"
                >
                  <div className="mb-[var(--s-5)] flex flex-wrap items-start justify-between gap-[var(--s-4)] max-md:flex-col max-md:items-stretch">
                    <div>
                      <h2 className="mb-[var(--s-1)] font-display text-[length:var(--t-h2)] font-bold tracking-[-0.03em]">
                        Review Topic Tags
                      </h2>
                      <p className="text-[length:var(--t-body)] text-muted">
                        Categories and tags students select when reviewing their
                        university experience.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn--primary h-[44px] px-[var(--s-3)] text-[13px]"
                      id="btn-add-tag"
                      onClick={() => setTagModal({ open: true, item: null })}
                    >
                      + Add New Tag
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-[var(--r-md)] border border-[var(--line)] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                    {tagsLoading ? (
                      <div className="p-[var(--s-8)] text-center text-[length:var(--t-body)] text-muted">
                        Loading review tags...
                      </div>
                    ) : (
                      <table className="w-full border-collapse text-left text-[length:var(--t-small)]">
                        <thead>
                          <tr>
                            {[
                              "Display Order",
                              "Tag Name",
                              "Description",
                              "Status",
                              "Actions",
                            ].map((heading) => (
                              <th
                                key={heading}
                                className="whitespace-nowrap border-b border-[var(--line)] bg-surface px-[var(--s-4)] py-[var(--s-3)] text-[12px] font-semibold uppercase tracking-[0.05em] text-muted"
                              >
                                {heading}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {tags.map((tag) => (
                            <tr
                              key={tag.tagId}
                              className="border-b border-[var(--line)] last:border-b-0 hover:bg-[#f3f3f3]/50"
                            >
                              <td className="w-[80px] px-[var(--s-4)] py-[var(--s-3)] text-center align-middle font-semibold">
                                #{tag.displayOrder}
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <strong>{tag.name}</strong>
                                <div className="mt-1">
                                  <span
                                    className={pillVariant(
                                      tag.ratingRubric ? "verified" : "neutral",
                                    )}
                                  >
                                    {tag.ratingRubric
                                      ? "Custom 1–5 rubric"
                                      : "Default scale"}
                                  </span>
                                </div>
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <div className="flex flex-col gap-1">
                                  <span>{tag.description}</span>
                                  {tag.longDescription ? (
                                    <span className="text-[12px] leading-[1.45] text-muted">
                                      {tag.longDescription}
                                    </span>
                                  ) : null}
                                </div>
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <span
                                  className={pillVariant(
                                    tag.isActive ? "active" : "neutral",
                                  )}
                                >
                                  {tag.isActive ? "Active" : "Inactive"}
                                </span>
                              </td>
                              <td className="px-[var(--s-4)] py-[var(--s-3)] align-middle">
                                <div className="flex flex-wrap items-center gap-[var(--s-2)]">
                                  <button
                                    type="button"
                                    className={TABLE_ACTION_CLASS}
                                    onClick={() =>
                                      setTagModal({ open: true, item: tag })
                                    }
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    className={TABLE_ACTION_CLASS}
                                    onClick={() => {
                                      void handleToggleTagActive(tag);
                                    }}
                                  >
                                    {tag.isActive ? "Deactivate" : "Activate"}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </section>
              ) : null}
            </div>
          </div>
        ) : null}
      </main>

      {/* Modals */}
      <AdminConfirmDialog
        modal={confirmModal}
        onClose={() => setConfirmModal(null)}
      />

      <AdminRejectPostDialog
        open={Boolean(rejectModalPost)}
        post={rejectModalPost}
        onClose={() => setRejectModalPost(null)}
        onRejected={(message) => {
          showToast(message);
          refreshAfterApprovalAction();
        }}
      />

      <AdminUniversityDialog
        open={uniModal.open}
        university={uniModal.item}
        onClose={() => setUniModal({ open: false, item: null })}
        onSaved={(message) => {
          showToast(message);
          void loadUniversities();
          void loadMetrics();
        }}
      />

      <AdminDepartmentDialog
        open={deptModal.open}
        department={deptModal.item}
        onClose={() => setDeptModal({ open: false, item: null })}
        onSaved={(message) => {
          showToast(message);
          void loadDepartments();
          void loadMetrics();
        }}
      />

      <AdminTagDialog
        open={tagModal.open}
        tag={tagModal.item}
        onClose={() => setTagModal({ open: false, item: null })}
        onSaved={(message) => {
          showToast(message);
          void loadTags();
          void loadMetrics();
        }}
      />

      {/* Toast Notification */}
      {toast ? (
        <div
          id="admin-toast"
          role="status"
          aria-live="polite"
          className={`toast-in fixed right-[var(--s-6)] bottom-[var(--s-6)] z-50 rounded-[var(--r-md)] px-[var(--s-5)] py-[var(--s-3)] text-[length:var(--t-small)] font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.15)] ${
            toast.isError ? "bg-[#b91c1c]" : "bg-ink"
          }`}
        >
          {toast.message}
        </div>
      ) : null}
    </>
  );
}
