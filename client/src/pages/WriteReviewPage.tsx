import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactElement,
} from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowIcon, FormStatus, type StatusState } from "../components/FormField";
import { Navbar } from "../components/Navbar";
import {
  PostingRulesAside,
  PostingRulesCompact,
} from "../components/PostingRulesPanel";
import type { PostTagOption } from "../components/PostsFilterRail";
import {
  getCurrentUser,
  getJson,
  getUniversityDepartments,
  isRecord,
  logoutUser,
  patchJson,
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
import type { MyPostItem } from "./ProfilePage";

export type ReviewSentiment = "positive" | "neutral" | "negative";
type SentimentChoice = "" | ReviewSentiment;

type FieldErrors = {
  title?: string;
  content?: string;
  sentiment?: string;
  tags?: string;
};

type ReviewDraft = {
  title: string;
  content: string;
  sentiment: SentimentChoice;
  tagIds: string[];
};

const MAX_COMPOSER_TAGS = 2;
const MIN_TITLE_LENGTH = 3;
const MAX_TITLE_LENGTH = 50;
const MIN_CONTENT_LENGTH = 10;
const MAX_CONTENT_LENGTH = 2000;

const SENTIMENT_OPTIONS: ReadonlyArray<{
  value: ReviewSentiment;
  label: string;
  dotIdle: string;
  dotActive: string;
}> = [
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

function isReviewSentiment(value: unknown): value is ReviewSentiment {
  return value === "positive" || value === "neutral" || value === "negative";
}

function draftStorageKey(userId: string): string {
  return `uniopinion:reviewDraft:${userId}`;
}

function restoreReviewDraft(
  userId: string,
  validTagIds: ReadonlySet<string>,
): ReviewDraft {
  const empty: ReviewDraft = {
    title: "",
    content: "",
    sentiment: "",
    tagIds: [],
  };

  const raw = readSessionStorage(draftStorageKey(userId));
  if (!raw) return empty;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return empty;

    const title = typeof parsed.title === "string" ? parsed.title.slice(0, MAX_TITLE_LENGTH) : "";
    const content =
      typeof parsed.content === "string"
        ? parsed.content.slice(0, MAX_CONTENT_LENGTH)
        : "";
    const sentiment: SentimentChoice = isReviewSentiment(parsed.sentiment)
      ? parsed.sentiment
      : "";
    const rawTags = Array.isArray(parsed.tagIds) ? parsed.tagIds : [];
    const tagIds = Array.from(
      new Set(
        rawTags.filter(
          (id): id is string => typeof id === "string" && validTagIds.has(id),
        ),
      ),
    ).slice(0, MAX_COMPOSER_TAGS);

    return { title, content, sentiment, tagIds };
  } catch {
    return empty;
  }
}

export function WriteReviewPage(): ReactElement {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const editPostId = searchParams.get("edit")?.trim() || "";
  const isEditMode = Boolean(editPostId);

  usePageSetup(isEditMode ? "UniOpinion: Edit review" : "UniOpinion: Write a review");

  const [user, setUser] = useState<SessionUser | null>(null);
  const [departments, setDepartments] = useState<UniversityDepartmentItem[]>([]);
  const [activeTags, setActiveTags] = useState<PostTagOption[]>([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [tagsError, setTagsError] = useState("");
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [editPost, setEditPost] = useState<MyPostItem | null>(null);
  const [editError, setEditError] = useState("");

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [sentiment, setSentiment] = useState<SentimentChoice>("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ text: string; state: StatusState }>({
    text: "",
    state: "",
  });

  const titleInputRef = useRef<HTMLInputElement>(null);
  const contentTextareaRef = useRef<HTMLTextAreaElement>(null);
  const firstSentimentRef = useRef<HTMLInputElement>(null);
  const firstTagRef = useRef<HTMLInputElement>(null);

  const syncTextareaHeight = useCallback(() => {
    const textarea = contentTextareaRef.current;
    if (!textarea) return;
    const minHeight = window.innerWidth < 768 ? 120 : 140;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.max(textarea.scrollHeight, minHeight)}px`;
  }, []);

  const stateEditPost = useMemo<MyPostItem | null>(() => {
    if (!isEditMode || !isRecord(location.state) || !isRecord(location.state.editPost)) {
      return null;
    }
    const candidate = location.state.editPost as unknown as MyPostItem;
    return candidate.postId === editPostId ? candidate : null;
  }, [editPostId, isEditMode, location.state]);

  const loadPageData = useCallback(async () => {
    setLoadingInit(true);
    setTagsError("");
    setEditError("");
    setEditPost(null);

    let currentUser: SessionUser | null = null;
    try {
      currentUser = await getCurrentUser();
      if (redirectIfProfileIncomplete(currentUser)) return;
      setUser(currentUser);
    } catch {
      setUser(null);
    }

    const [deptResult, tagsResult] = await Promise.allSettled([
      getUniversityDepartments(),
      getJson<{ tags?: PostTagOption[] }>("/api/posts/tags"),
    ]);

    if (deptResult.status === "fulfilled") {
      setDepartments(deptResult.value);
    }

    let loadedTags: PostTagOption[] = [];
    if (tagsResult.status === "fulfilled") {
      loadedTags = Array.isArray(tagsResult.value.tags)
        ? tagsResult.value.tags
        : [];
      setActiveTags(loadedTags);
    } else {
      setActiveTags([]);
      setTagsError(
        tagsResult.reason instanceof Error
          ? tagsResult.reason.message
          : "Topics could not be loaded.",
      );
    }

    if (currentUser && isEditMode) {
      let targetPost: MyPostItem | null = stateEditPost;
      if (!targetPost) {
        try {
          const mineRes = await getJson<{ posts?: MyPostItem[] }>(
            "/api/posts/mine?page=1&limit=50",
          );
          targetPost =
            (mineRes.posts ?? []).find((item) => item.postId === editPostId) ??
            null;
        } catch {
          targetPost = null;
        }
      }

      if (
        !targetPost ||
        (targetPost.status !== "pending" && targetPost.status !== "rejected")
      ) {
        setEditError("Only pending or rejected reviews can be edited.");
      } else {
        setEditPost(targetPost);
        setTitle(targetPost.title ?? "");
        setContent(targetPost.content);
        setSentiment(
          isReviewSentiment(targetPost.sentiment) ? targetPost.sentiment : "",
        );
        setSelectedTags(targetPost.tags.map((tag) => tag.tagId));
      }
      setDraftHydrated(false);
    } else if (currentUser) {
      const validIds = new Set(loadedTags.map((tag) => tag.tagId));
      const restored = restoreReviewDraft(currentUser.userId, validIds);
      setTitle(restored.title);
      setContent(restored.content);
      setSentiment(restored.sentiment);
      setSelectedTags(restored.tagIds);
      setDraftHydrated(true);
    } else {
      setDraftHydrated(true);
    }

    setLoadingInit(false);
  }, [editPostId, isEditMode, stateEditPost]);

  useEffect(() => {
    void loadPageData();
  }, [loadPageData]);

  // Auto-save in-progress draft per signed-in user (create mode only)
  useEffect(() => {
    if (isEditMode || !draftHydrated || !user) return;
    const key = draftStorageKey(user.userId);
    const hasDraft =
      title.length > 0 ||
      content.length > 0 ||
      sentiment !== "" ||
      selectedTags.length > 0;

    if (!hasDraft) {
      removeSessionStorage(key);
      return;
    }

    const payload: ReviewDraft = {
      title,
      content,
      sentiment,
      tagIds: selectedTags,
    };
    writeSessionStorage(key, JSON.stringify(payload));
  }, [content, draftHydrated, isEditMode, selectedTags, sentiment, title, user]);

  // Keep textarea height synced to line count (zero internal scrollbar)
  useLayoutEffect(() => {
    syncTextareaHeight();
  }, [content, loadingInit, syncTextareaHeight, user]);

  useEffect(() => {
    window.addEventListener("resize", syncTextareaHeight, { passive: true });
    return () => {
      window.removeEventListener("resize", syncTextareaHeight);
    };
  }, [syncTextareaHeight]);

  const affiliationText = useMemo(() => {
    if (!user?.universityDepartmentId) return "";
    const match = departments.find(
      (item) => item.universityDepartmentId === user.universityDepartmentId,
    );
    return match ? `${match.universityName} · ${match.departmentName}` : "";
  }, [departments, user]);

  const hasAnyDraft =
    title.length > 0 ||
    content.length > 0 ||
    sentiment !== "" ||
    selectedTags.length > 0;

  function clearFieldError(field: keyof FieldErrors): void {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleToggleTag(tagId: string): void {
    if (isEditMode) return;
    clearFieldError("tags");
    setStatus({ text: "", state: "" });
    setSelectedTags((prev) => {
      if (prev.includes(tagId)) {
        return prev.filter((item) => item !== tagId);
      }
      if (prev.length >= MAX_COMPOSER_TAGS) {
        return prev;
      }
      return [...prev, tagId];
    });
  }

  function handleClearDraft(): void {
    setTitle("");
    setContent("");
    setSentiment("");
    setSelectedTags([]);
    setFieldErrors({});
    setStatus({ text: "", state: "" });
    if (user) {
      removeSessionStorage(draftStorageKey(user.userId));
    }
    titleInputRef.current?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!user || submitting) return;

    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    const nextErrors: FieldErrors = {};

    if (trimmedTitle.length < MIN_TITLE_LENGTH) {
      nextErrors.title = `Headline must be at least ${MIN_TITLE_LENGTH} characters long.`;
    } else if (trimmedTitle.length > MAX_TITLE_LENGTH) {
      nextErrors.title = `Headline cannot exceed ${MAX_TITLE_LENGTH} characters.`;
    }

    if (trimmedContent.length < MIN_CONTENT_LENGTH) {
      nextErrors.content = `Review must be at least ${MIN_CONTENT_LENGTH} characters long.`;
    } else if (trimmedContent.length > MAX_CONTENT_LENGTH) {
      nextErrors.content = `Review cannot exceed ${MAX_CONTENT_LENGTH} characters.`;
    }

    if (!isEditMode) {
      if (!sentiment) {
        nextErrors.sentiment =
          "Select whether this review is positive, neutral, or negative.";
      }

      if (selectedTags.length < 1) {
        nextErrors.tags = "Select at least 1 topic tag.";
      }
    }

    const errorKeys = Object.keys(nextErrors) as Array<keyof FieldErrors>;
    if (errorKeys.length > 0) {
      setFieldErrors(nextErrors);
      setStatus({
        text: `Fix ${errorKeys.length} ${errorKeys.length === 1 ? "field" : "fields"} above before submitting.`,
        state: "error",
      });

      if (nextErrors.title) titleInputRef.current?.focus();
      else if (nextErrors.content) contentTextareaRef.current?.focus();
      else if (nextErrors.sentiment) firstSentimentRef.current?.focus();
      else if (nextErrors.tags) firstTagRef.current?.focus();
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    if (isEditMode && editPost) {
      setStatus({ text: "Saving your changes...", state: "" });
      try {
        await patchJson(`/api/posts/${encodeURIComponent(editPost.postId)}`, {
          title: trimmedTitle,
          content: trimmedContent,
        });

        navigate("/profile", {
          state: {
            submittedNotice:
              editPost.status === "rejected"
                ? "Review updated and resubmitted for admin approval."
                : "Review updated. Still waiting for admin approval.",
          },
        });
      } catch (error) {
        setStatus({
          text:
            error instanceof Error
              ? error.message
              : "Could not save your changes.",
          state: "error",
        });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setStatus({ text: "Submitting your review...", state: "" });

    try {
      await postJson("/api/posts", {
        title: trimmedTitle,
        content: trimmedContent,
        sentiment,
        tagIds: selectedTags,
      });

      removeSessionStorage(draftStorageKey(user.userId));
      navigate("/profile", {
        state: {
          submittedNotice:
            "Submitted — your post will appear in the feed once an admin approves it.",
        },
      });
    } catch (error) {
      setStatus({
        text:
          error instanceof Error
            ? error.message
            : "Could not submit your review.",
        state: "error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout(): Promise<void> {
    await logoutUser();
    setUser(null);
    setFieldErrors({});
    setStatus({ text: "", state: "" });
  }

  const isTitleOverLimit = title.length > MAX_TITLE_LENGTH;
  const isContentOverLimit = content.length > MAX_CONTENT_LENGTH;

  const displayedTags = useMemo<PostTagOption[]>(() => {
    if (!isEditMode || !editPost) return activeTags;
    const knownIds = new Set(activeTags.map((tag) => tag.tagId));
    const extras: PostTagOption[] = editPost.tags
      .filter((tag) => !knownIds.has(tag.tagId))
      .map((tag, index) => ({
        tagId: tag.tagId,
        name: tag.name,
        description: "",
        displayOrder: activeTags.length + index,
      }));
    return [...activeTags, ...extras];
  }, [activeTags, editPost, isEditMode]);

  return (
    <>
      <Navbar
        skipHref="#write-review-main"
        active={isEditMode ? "profile" : "posts"}
        user={user}
        showSessionActions
        onLogout={handleLogout}
      />

      <main id="write-review-main" className="pt-[var(--nav)]">
        <section
          className="page-section page-section--full"
          data-enter=""
          aria-labelledby="write-review-title"
        >
          <div className="wrap">
            <div className="pt-[var(--s-5)] pb-[var(--s-9)] max-sm:pt-[var(--s-4)] max-sm:pb-[var(--s-8)]">
              {/* Two separate pure-white columns at >= 768px (tablet & desktop); single column < 768px */}
              <div className="w-full items-start [display:grid] grid-cols-1 gap-[var(--s-6)] md:grid-cols-[minmax(0,1fr)_248px] md:gap-[var(--s-5)] lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-[var(--s-7)] xl:grid-cols-[minmax(0,1fr)_360px]">
                {/* Left Column: Borderless Writing Canvas */}
                <div className="flex min-w-0 flex-col gap-[var(--s-5)]">
                  <header className="flex flex-col gap-[var(--s-2)] border-b border-[var(--line)] pb-[var(--s-4)]">
                    <Link
                      to={isEditMode ? "/profile" : "/posts"}
                      className="m-link inline-flex w-fit items-center gap-1.5 text-[length:var(--t-small)] font-medium text-support transition-colors hover:text-ink max-md:min-h-[44px]"
                    >
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.65"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M13 8H3" />
                        <path d="M7.5 3.5 3 8l4.5 4.5" />
                      </svg>
                      <span>{isEditMode ? "Back to profile" : "Back to reviews"}</span>
                    </Link>

                    <h1
                      id="write-review-title"
                      className="font-display text-[clamp(24px,2.2vw,32px)] font-medium leading-[1.16] tracking-[-0.032em] text-ink"
                    >
                      {isEditMode ? "Edit review" : "Write a review"}
                    </h1>

                    {!loadingInit && user ? (
                      <div
                        id="composer-affiliation"
                        className="flex flex-wrap items-center gap-x-[var(--s-2)] gap-y-1 text-[length:var(--t-label)] leading-[1.45] text-support"
                      >
                        {affiliationText ? (
                          <span
                            id="composer-affiliation-text"
                            className="font-medium text-ink"
                          >
                            {affiliationText}
                          </span>
                        ) : null}
                        {affiliationText ? (
                          <span aria-hidden="true">·</span>
                        ) : null}
                        {user.isVerified ? (
                          <span
                            id="composer-verification-note"
                            data-state="verified"
                            className="inline-flex items-center gap-1 font-medium text-mint-ink"
                          >
                            <span
                              className="inline-flex h-[15px] w-[15px] flex-none items-center justify-center rounded-full bg-accent text-mint-ink"
                              aria-hidden="true"
                            >
                              <svg
                                width="10"
                                height="10"
                                viewBox="0 0 16 16"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                              </svg>
                            </span>
                            <span>Verified student · 2× vote weight active</span>
                          </span>
                        ) : (
                          <span id="composer-verification-note">
                            Unverified account ·{" "}
                            <Link
                              className="m-link text-ink underline decoration-[var(--line-strong)] underline-offset-4"
                              to="/verify-edu"
                            >
                              Verify university email
                            </Link>{" "}
                            for 2× vote weight and campus ratings.
                          </span>
                        )}
                      </div>
                    ) : null}
                  </header>

                  {/* Mobile & Narrow (< 768px) Choice 1: Compact open Posting Rules with Hide/Show */}
                  <PostingRulesCompact />

                  {loadingInit ? (
                    <div
                      className="rounded-[var(--r-md)] border border-[var(--line)] bg-bg px-[var(--s-5)] py-[var(--s-4)] text-[length:var(--t-small)] text-support"
                      role="status"
                      aria-live="polite"
                    >
                      Loading review form...
                    </div>
                  ) : !user ? (
                    <div
                      id="composer-unauth"
                      className="flex flex-col gap-[var(--s-4)] rounded-[var(--r-md)] border border-[var(--line)] bg-surface p-[var(--s-5)]"
                    >
                      <div className="flex flex-col gap-1">
                        <h2 className="font-display text-[20px] font-medium leading-[1.25] tracking-[-0.02em] text-ink">
                          Sign in to write a review
                        </h2>
                        <p className="max-w-[54ch] text-[length:var(--t-small)] leading-[1.55] text-support">
                          Sign in with your UniOpinion account to publish a campus
                          review under your @username. Your email is never shown.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-[var(--s-3)] max-sm:flex-col max-sm:items-stretch">
                        <Link
                          className="btn btn--primary max-sm:w-full"
                          to="/"
                        >
                          <span>Sign in to review</span>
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
                  ) : isEditMode && editError ? (
                    <div
                      id="composer-edit-error"
                      className="flex flex-col gap-[var(--s-4)] rounded-[var(--r-md)] border border-[color-mix(in_oklab,#a22d25_28%,transparent)] bg-surface p-[var(--s-5)]"
                    >
                      <div className="flex flex-col gap-1">
                        <h2 className="font-display text-[20px] font-medium leading-[1.25] tracking-[-0.02em] text-ink">
                          Review unavailable for editing
                        </h2>
                        <p className="text-[length:var(--t-small)] leading-[1.55] text-danger">
                          {editError}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-[var(--s-3)]">
                        <Link className="btn btn--primary" to="/profile">
                          Back to profile
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <form
                      id="composer-form"
                      className="flex flex-col gap-[var(--s-6)]"
                      noValidate
                      onSubmit={(event) => {
                        void handleSubmit(event);
                      }}
                    >
                      {isEditMode &&
                      editPost?.status === "rejected" &&
                      editPost.rejectionReason ? (
                        <div
                          id="composer-rejection-reason"
                          className="rounded-[var(--r-md)] border border-[#fca5a5] bg-[#fef2f2] px-[var(--s-4)] py-[var(--s-3)] text-[length:var(--t-small)] text-[#991b1b] break-words [overflow-wrap:anywhere]"
                        >
                          <strong className="font-semibold">
                            Admin feedback:
                          </strong>{" "}
                          {editPost.rejectionReason}
                        </div>
                      ) : null}
                      {/* Headline (borderless editorial input) */}
                      <div className="flex flex-col gap-[var(--s-2)]">
                        <div className="flex items-baseline justify-between gap-[var(--s-2)]">
                          <label
                            htmlFor="post-title"
                            className="text-[length:var(--t-small)] font-medium text-support"
                          >
                            Headline
                          </label>
                          <span
                            id="title-char-counter"
                            className={`mono text-[length:var(--t-label)] tabular-nums ${
                              isTitleOverLimit ? "text-danger" : "text-support"
                            }`}
                          >
                            {title.length} / {MAX_TITLE_LENGTH}
                          </span>
                        </div>
                        <input
                          ref={titleInputRef}
                          id="post-title"
                          name="title"
                          type="text"
                          minLength={MIN_TITLE_LENGTH}
                          maxLength={MAX_TITLE_LENGTH}
                          required
                          aria-invalid={fieldErrors.title ? "true" : undefined}
                          aria-describedby="post-title-error"
                          placeholder="Write a short, specific headline..."
                          className={`min-h-[48px] w-full rounded-none border-0 border-b bg-transparent px-0 pb-2.5 font-display text-[clamp(18px,2vw,24px)] font-medium leading-[1.3] tracking-[-0.025em] text-ink transition-colors duration-150 placeholder:font-normal placeholder:text-support/75 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink ${
                            fieldErrors.title
                              ? "border-danger focus:border-danger"
                              : "border-[var(--line)] hover:border-[var(--line-strong)] focus:border-ink"
                          }`}
                          value={title}
                          onChange={(event) => {
                            setTitle(event.target.value);
                            clearFieldError("title");
                            setStatus({ text: "", state: "" });
                          }}
                        />
                        <p
                          id="post-title-error"
                          className="uniopinion-field-error text-[length:var(--t-small)] leading-[1.4]"
                          hidden={!fieldErrors.title}
                        >
                          {fieldErrors.title ?? ""}
                        </p>
                      </div>

                      {/* Review body (auto-growing borderless textarea — zero internal scrollbar) */}
                      <div className="flex flex-col gap-[var(--s-2)]">
                        <div className="flex items-baseline justify-between gap-[var(--s-2)]">
                          <label
                            htmlFor="post-content"
                            className="text-[length:var(--t-small)] font-medium text-support"
                          >
                            Your review
                          </label>
                          <span
                            id="char-counter"
                            className={`mono text-[length:var(--t-label)] tabular-nums ${
                              isContentOverLimit
                                ? "text-danger"
                                : "text-support"
                            }`}
                          >
                            {content.length} / {MAX_CONTENT_LENGTH}
                          </span>
                        </div>
                        <textarea
                          ref={contentTextareaRef}
                          id="post-content"
                          name="content"
                          rows={4}
                          minLength={MIN_CONTENT_LENGTH}
                          maxLength={MAX_CONTENT_LENGTH}
                          required
                          aria-invalid={
                            fieldErrors.content ? "true" : undefined
                          }
                          aria-describedby="post-content-error"
                          placeholder="Describe coursework quality, teaching support, labs, advising, or campus life..."
                          className={`block min-h-[140px] w-full resize-none overflow-hidden rounded-none border-0 border-b bg-transparent px-0 pb-3 font-[inherit] text-[length:var(--t-body)] leading-[1.65] text-ink transition-colors duration-150 placeholder:text-support/75 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink max-md:min-h-[120px] ${
                            fieldErrors.content
                              ? "border-danger focus:border-danger"
                              : "border-[var(--line)] hover:border-[var(--line-strong)] focus:border-ink"
                          }`}
                          value={content}
                          onChange={(event) => {
                            setContent(event.target.value);
                            clearFieldError("content");
                            setStatus({ text: "", state: "" });
                          }}
                        />
                        <p
                          id="post-content-error"
                          className="uniopinion-field-error text-[length:var(--t-small)] leading-[1.4]"
                          hidden={!fieldErrors.content}
                        >
                          {fieldErrors.content ?? ""}
                        </p>
                      </div>

                      {/* Sentiment (intentionally unselected by default) */}
                      <fieldset
                        className="m-0 flex flex-col gap-[var(--s-2)] border-0 p-0"
                        aria-describedby="post-sentiment-error"
                      >
                        <div className="mb-[var(--s-2)] flex items-baseline justify-between gap-[var(--s-2)]">
                          <legend className="p-0 text-[length:var(--t-small)] font-medium text-ink">
                            Sentiment
                          </legend>
                          <span className="text-[length:var(--t-label)] text-support">
                            {isEditMode
                              ? "Locked after submission"
                              : sentiment
                                ? "Selected"
                                : "Choose one"}
                          </span>
                        </div>
                        <div
                          id="post-sentiment"
                          className="flex flex-wrap gap-[var(--s-2)] max-sm:[display:grid] max-sm:grid-cols-3"
                        >
                          {SENTIMENT_OPTIONS.map((option, index) => {
                            const checked = sentiment === option.value;
                            return (
                              <label
                                key={option.value}
                                className={`relative inline-flex min-h-[44px] select-none items-center justify-center gap-[var(--s-2)] rounded-[var(--r-btn)] border px-[var(--s-4)] text-[length:var(--t-small)] transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink max-sm:px-[var(--s-2)] ${
                                  isEditMode
                                    ? "cursor-not-allowed opacity-70"
                                    : "cursor-pointer"
                                } ${
                                  checked
                                    ? "border-ink bg-ink font-medium text-bg"
                                    : fieldErrors.sentiment
                                      ? "border-danger/60 bg-bg font-normal text-ink hover:border-ink"
                                      : "border-[var(--line)] bg-bg font-normal text-support hover:border-[var(--line-strong)] hover:text-ink"
                                }`}
                              >
                                <input
                                  ref={index === 0 ? firstSentimentRef : undefined}
                                  type="radio"
                                  name="sentiment"
                                  value={option.value}
                                  checked={checked}
                                  disabled={isEditMode}
                                  onChange={() => {
                                    if (isEditMode) return;
                                    setSentiment(option.value);
                                    clearFieldError("sentiment");
                                    setStatus({ text: "", state: "" });
                                  }}
                                  className="sr-only"
                                />
                                <span
                                  className={`h-[7px] w-[7px] flex-none rounded-full ${
                                    checked ? option.dotActive : option.dotIdle
                                  }`}
                                  aria-hidden="true"
                                />
                                <span>{option.label}</span>
                              </label>
                            );
                          })}
                        </div>
                        <p
                          id="post-sentiment-error"
                          className="uniopinion-field-error text-[length:var(--t-small)] leading-[1.4]"
                          hidden={!fieldErrors.sentiment}
                        >
                          {fieldErrors.sentiment ?? ""}
                        </p>
                      </fieldset>

                      {/* Topic tags (select 1–2) */}
                      <fieldset
                        className="m-0 flex flex-col gap-[var(--s-2)] border-0 p-0"
                        aria-describedby="post-tags-error"
                      >
                        <div className="mb-[var(--s-2)] flex items-baseline justify-between gap-[var(--s-2)]">
                          <legend className="p-0 text-[length:var(--t-small)] font-medium text-ink">
                            Topics (select 1–{MAX_COMPOSER_TAGS})
                          </legend>
                          <span className="mono text-[length:var(--t-label)] tabular-nums text-support">
                            {isEditMode
                              ? "Locked after submission"
                              : `${selectedTags.length} / ${MAX_COMPOSER_TAGS}`}
                          </span>
                        </div>

                        {tagsError && !isEditMode ? (
                          <div
                            className="flex flex-wrap items-center justify-between gap-[var(--s-3)] rounded-[var(--r-sm)] border border-[color-mix(in_oklab,#a22d25_28%,transparent)] bg-bg px-[var(--s-4)] py-[var(--s-3)] text-[length:var(--t-small)] text-danger"
                            role="status"
                          >
                            <span>{tagsError}</span>
                            <button
                              type="button"
                              className="btn btn--secondary btn--sm max-lg:h-[44px]"
                              onClick={() => {
                                void loadPageData();
                              }}
                            >
                              Try again
                            </button>
                          </div>
                        ) : displayedTags.length === 0 ? (
                          <p className="text-[length:var(--t-small)] text-support">
                            No active topics are available right now.
                          </p>
                        ) : (
                          <div
                            id="composer-tags-container"
                            className="flex flex-wrap gap-[var(--s-2)]"
                            role="group"
                            aria-label="Topic tags"
                          >
                            {displayedTags.map((tag, index) => {
                              const checked = selectedTags.includes(tag.tagId);
                              const disabled =
                                isEditMode ||
                                (!checked &&
                                  selectedTags.length >= MAX_COMPOSER_TAGS);
                              return (
                                <label
                                  key={tag.tagId}
                                  className={`tag-pill-check relative inline-flex min-h-[38px] select-none items-center gap-[var(--s-1)] rounded-[var(--r-btn)] border px-[var(--s-3)] py-[var(--s-1)] text-[length:var(--t-label)] transition-colors duration-150 max-lg:min-h-[44px] ${
                                    isEditMode ? "opacity-75" : ""
                                  } ${
                                    checked
                                      ? disabled
                                        ? "cursor-not-allowed border-ink bg-ink font-medium text-bg"
                                        : "cursor-pointer border-ink bg-ink font-medium text-bg"
                                      : disabled
                                        ? "cursor-not-allowed border-[var(--line)] bg-surface text-support opacity-55"
                                        : "cursor-pointer border-[var(--line)] bg-bg text-support hover:border-[var(--line-strong)] hover:text-ink"
                                  }`}
                                >
                                  <input
                                    ref={index === 0 ? firstTagRef : undefined}
                                    type="checkbox"
                                    name="tags"
                                    value={tag.tagId}
                                    checked={checked}
                                    disabled={disabled}
                                    onChange={() => handleToggleTag(tag.tagId)}
                                    className="sr-only"
                                  />
                                  <span>#{tag.name}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}

                        <p
                          id="post-tags-error"
                          className="uniopinion-field-error text-[length:var(--t-small)] leading-[1.4]"
                          hidden={!fieldErrors.tags}
                        >
                          {fieldErrors.tags ?? ""}
                        </p>
                      </fieldset>

                      {/* Submit bar */}
                      <div className="flex flex-wrap items-center justify-between gap-[var(--s-4)] border-t border-[var(--line)] pt-[var(--s-4)] max-sm:flex-col max-sm:items-stretch">
                        <span className="text-[length:var(--t-label)] text-support max-sm:order-2 max-sm:text-center">
                          Posting as{" "}
                          <strong className="font-medium text-ink">
                            {user.username ? `@${user.username}` : "Student"}
                          </strong>{" "}
                          · Email stays private
                        </span>

                        <div className="flex items-center gap-[var(--s-3)] max-sm:order-1 max-sm:flex-col max-sm:items-stretch">
                          {isEditMode ? (
                            <Link
                              id="composer-cancel-btn"
                              className="btn btn--secondary max-sm:order-2 max-sm:w-full"
                              to="/profile"
                            >
                              Cancel
                            </Link>
                          ) : (
                            <button
                              type="button"
                              id="composer-clear-btn"
                              className="btn btn--secondary max-sm:order-2 max-sm:w-full"
                              disabled={submitting || !hasAnyDraft}
                              onClick={handleClearDraft}
                            >
                              Clear draft
                            </button>
                          )}
                          <button
                            type="submit"
                            id="composer-submit-btn"
                            className="btn btn--primary max-sm:order-1 max-sm:w-full"
                            disabled={
                              submitting || (!isEditMode && Boolean(tagsError))
                            }
                          >
                            <span>
                              {isEditMode
                                ? submitting
                                  ? "Saving..."
                                  : editPost?.status === "rejected"
                                    ? "Save & resubmit"
                                    : "Save changes"
                                : submitting
                                  ? "Submitting..."
                                  : "Submit review"}
                            </span>
                            <ArrowIcon />
                          </button>
                        </div>
                      </div>

                      <FormStatus
                        id="composer-status"
                        message={status.text}
                        state={status.state}
                      />
                    </form>
                  )}
                </div>

                {/* Right Column (>= 768px): Separate Pure-White Posting Rules */}
                <PostingRulesAside />
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
