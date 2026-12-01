import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { formatRelativeDate } from "../lib/format";
import type { PostTagOption } from "./PostsFilterRail";

export type PostItem = {
  postId: string;
  title?: string | null;
  content: string;
  sentiment: "positive" | "neutral" | "negative" | string;
  createdAt: string;
  score: number;
  upvotes?: number;
  downvotes?: number;
  userVote: -1 | 0 | 1 | null;
  isAuthor: boolean;
  authorUsername?: string;
  authorVerified: boolean;
  university: { name: string; shortName?: string };
  department: { name: string; abbreviation?: string };
  tags?: PostTagOption[];
};

type PostCardProps = {
  post: PostItem;
  isBusy: boolean;
  onVote: (post: PostItem, direction: 1 | -1) => Promise<void>;
  onReport: (postId: string) => void;
};

const MAX_COLLAPSED_CHARS = 280;
const MAX_COLLAPSED_LINES = 4;

const SENTIMENT_BADGE_STYLES: Record<string, { badgeClass: string; label: string }> = {
  positive: {
    badgeClass:
      "border border-[rgba(12,166,120,0.28)] bg-[#e6fcf5] text-[#0b6e4f]",
    label: "Positive",
  },
  neutral: {
    badgeClass:
      "border border-[rgba(35,35,35,0.16)] bg-[#efefef] text-[#3d3d3d]",
    label: "Neutral",
  },
  negative: {
    badgeClass:
      "border border-[rgba(201,42,42,0.26)] bg-[#fff0f0] text-[#b42318]",
    label: "Negative",
  },
};

function getCollapsedContent(content: string): {
  preview: string;
  isTruncated: boolean;
} {
  const lines = content.split("\n");
  const exceedsLines = lines.length > MAX_COLLAPSED_LINES;
  const lineBounded = exceedsLines
    ? lines.slice(0, MAX_COLLAPSED_LINES).join("\n")
    : content;

  if (!exceedsLines && lineBounded.length <= MAX_COLLAPSED_CHARS) {
    return { preview: content, isTruncated: false };
  }

  let cut = lineBounded;
  if (cut.length > MAX_COLLAPSED_CHARS) {
    const rawSlice = cut.slice(0, MAX_COLLAPSED_CHARS);
    const lastSpace = rawSlice.search(/\s+\S*$/);
    cut =
      lastSpace > Math.floor(MAX_COLLAPSED_CHARS * 0.6)
        ? rawSlice.slice(0, lastSpace)
        : rawSlice;
  }

  return {
    preview: `${cut.trimEnd()}…`,
    isTruncated: true,
  };
}

export function PostCard({
  post,
  isBusy,
  onVote,
  onReport,
}: PostCardProps): ReactElement {
  const [expanded, setExpanded] = useState(false);

  const sentimentMeta =
    SENTIMENT_BADGE_STYLES[post.sentiment] ?? SENTIMENT_BADGE_STYLES.neutral;
  const trimmedUsername = post.authorUsername?.trim();
  const displayAuthor = trimmedUsername ? `@${trimmedUsername}` : "Student";
  const trimmedTitle = post.title?.trim() || "";
  const agreeCount = post.upvotes ?? Math.max(0, post.score);
  const disagreeCount = post.downvotes ?? Math.max(0, -post.score);
  const agreed = post.userVote === 1;
  const disagreed = post.userVote === -1;
  const voteDisabled = isBusy || post.isAuthor;
  const agreeTitle = post.isAuthor
    ? "You cannot endorse your own review"
    : "Agree with this review";
  const disagreeTitle = post.isAuthor
    ? "You cannot endorse your own review"
    : "Disagree with this review";

  const { preview, isTruncated } = getCollapsedContent(post.content);
  const visibleContent = expanded || !isTruncated ? post.content : preview;
  const showFade = isTruncated && !expanded;

  return (
    <article
      id={`post-${post.postId}`}
      className="flex flex-col gap-[var(--s-2)] rounded-[var(--r-md)] border border-[var(--line)] bg-bg px-[var(--s-5)] py-[var(--s-4)] shadow-[0_1px_3px_rgba(0,0,0,0.02)] transition-[border-color,box-shadow] duration-150 hover:border-[var(--line-strong)] hover:shadow-[0_4px_14px_rgba(0,0,0,0.04)] motion-reduce:transition-none max-sm:px-[var(--s-4)] max-sm:py-[var(--s-3)]"
    >
      <header className="flex items-start justify-between gap-[var(--s-3)]">
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-1.5 leading-tight">
            {post.isAuthor && trimmedUsername ? (
              <Link
                to="/profile"
                title="View your profile"
                className="text-[14px] font-semibold tracking-[-0.01em] text-ink no-underline transition-colors hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                {displayAuthor}
              </Link>
            ) : (
              <span className="text-[14px] font-semibold tracking-[-0.01em] text-ink">
                {displayAuthor}
              </span>
            )}
            {post.authorVerified ? (
              <span
                className="inline-flex flex-none items-center"
                title="Verified university student"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="8"
                    cy="8"
                    r="7"
                    fill="var(--p-accent)"
                    stroke="#134e30"
                    strokeWidth="1.15"
                  />
                  <path
                    d="M5.1 8.2 7 10.1 11 6"
                    stroke="#134e30"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="sr-only">Verified student</span>
              </span>
            ) : null}
            <span className="text-[12px] text-muted/65" aria-hidden="true">
              ·
            </span>
            <time
              className="text-[12px] text-[#555555]"
              dateTime={post.createdAt}
            >
              {formatRelativeDate(post.createdAt)}
            </time>
          </div>

          <div className="inline-flex items-center gap-1.5 text-[12.5px] leading-snug text-[#555555]">
            <svg
              width="13"
              height="13"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="flex-none text-muted"
            >
              <path d="M2 6.5 8 3l6 3.5-6 3.5-6-3.5Z" />
              <path d="M4.2 7.8V11c0 1.1 1.7 2 3.8 2s3.8-.9 3.8-2V7.8" />
            </svg>
            <span className="min-w-0">
              {post.university.name}{" "}
              <span className="text-muted/65" aria-hidden="true">
                ·
              </span>{" "}
              <span title={post.department.name}>
                {post.department.abbreviation || post.department.name}
              </span>
            </span>
          </div>
        </div>

        <div className="inline-flex flex-none items-center gap-1">
          <span
            className={`inline-flex flex-none items-center rounded-[6px] px-2 py-0.5 text-[11.5px] font-semibold tracking-[0.01em] ${sentimentMeta.badgeClass}`}
          >
            {sentimentMeta.label}
          </span>
          {!post.isAuthor ? (
            <button
              type="button"
              aria-label="Report review"
              title="Report review"
              onClick={() => onReport(post.postId)}
              className="inline-flex h-7 w-7 flex-none cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[#555555] transition-[background-color,color,transform] duration-150 hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.94] motion-reduce:transition-none"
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
            </button>
          ) : null}
        </div>
      </header>

      <div className="flex flex-col gap-1">
        {trimmedTitle ? (
          <h2
            title={trimmedTitle}
            className="m-0 line-clamp-2 break-words text-[16.5px] font-semibold leading-[1.3] tracking-[-0.015em] text-[#1a1a1a] max-sm:text-[15px]"
          >
            {trimmedTitle}
          </h2>
        ) : null}

        <div className="relative">
          <div className="whitespace-pre-line break-words text-[14.5px] leading-[1.58] text-[#454545] max-sm:text-[14px]">
            {visibleContent}
          </div>
          {showFade ? (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-bg via-bg/75 to-transparent"
              aria-hidden="true"
            />
          ) : null}
        </div>

        {isTruncated ? (
          <div className="mt-0.5">
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-[12.5px] font-semibold text-[#1a1a1a] transition-colors hover:text-black hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span>{expanded ? "See less" : "See more"}</span>
              <svg
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={`transition-transform duration-150 motion-reduce:transition-none ${
                  expanded ? "rotate-180" : ""
                }`}
              >
                <path d="M4 6l4 4 4-4" />
              </svg>
            </button>
          </div>
        ) : null}
      </div>

      <footer className="mt-0.5 flex items-center gap-2 border-t border-black/8 pt-[var(--s-2)]">
        <div
          className="inline-flex flex-none items-stretch overflow-hidden rounded-full border border-black/22 bg-bg shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
          title="Agree or disagree to endorse this review"
        >
          <button
            type="button"
            disabled={voteDisabled}
            aria-label="Agree with this review"
            aria-pressed={agreed}
            title={agreeTitle}
            onClick={() => {
              void onVote(post, 1);
            }}
            className={`inline-flex h-[30px] items-center gap-1 border-0 px-2.5 text-[12.5px] font-semibold tabular-nums transition-[background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink motion-reduce:transition-none ${
              post.isAuthor
                ? "cursor-default bg-transparent text-ink/75"
                : agreed
                  ? "cursor-pointer bg-[#d3f9e8] text-[#0b6e4f]"
                  : "cursor-pointer bg-transparent text-ink hover:bg-[#e6fcf5] hover:text-[#0b6e4f]"
            }`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9.2" />
              <path d="m8.2 12.4 2.5 2.5 5.1-5.4" />
            </svg>
            <span id={`upvotes-${post.postId}`}>{agreeCount}</span>
          </button>

          <span
            className="w-px self-stretch bg-black/16"
            aria-hidden="true"
          />

          <button
            type="button"
            disabled={voteDisabled}
            aria-label="Disagree with this review"
            aria-pressed={disagreed}
            title={disagreeTitle}
            onClick={() => {
              void onVote(post, -1);
            }}
            className={`inline-flex h-[30px] items-center gap-1 border-0 px-2.5 text-[12.5px] font-semibold tabular-nums transition-[background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink motion-reduce:transition-none ${
              post.isAuthor
                ? "cursor-default bg-transparent text-ink/75"
                : disagreed
                  ? "cursor-pointer bg-[#ffe3e3] text-[#b42318]"
                  : "cursor-pointer bg-transparent text-ink hover:bg-[#fff0f0] hover:text-[#b42318]"
            }`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9.2" />
              <path d="m15.2 8.8-6.4 6.4M8.8 8.8l6.4 6.4" />
            </svg>
            <span id={`downvotes-${post.postId}`}>{disagreeCount}</span>
          </button>
        </div>

        {post.tags && post.tags.length > 0 ? (
          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
            {post.tags.slice(0, 2).map((tag) => (
              <span
                key={tag.tagId}
                title={`#${tag.name}`}
                className="inline-block min-w-0 truncate rounded-full border border-black/16 bg-[#f2f2f2] px-2 py-[2px] text-[11px] font-medium text-[#2b2b2b]"
              >
                #{tag.name}
              </span>
            ))}
          </div>
        ) : null}
      </footer>
    </article>
  );
}
