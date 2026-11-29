import type { FormEvent, MouseEvent, ReactElement, RefObject } from "react";
import { Link } from "react-router-dom";
import type { SessionUser } from "../lib/api";
import { ArrowIcon, FormStatus, type StatusState } from "./FormField";
import type { PostTagOption } from "./PostsFilterRail";

export type ComposerSentiment = "positive" | "neutral" | "negative";

export type ComposerStatusMessage = {
  text: string;
  state: StatusState;
};

type PostComposerDialogProps = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  firstControlRef: RefObject<HTMLInputElement | null>;
  signInLinkRef: RefObject<HTMLAnchorElement | null>;
  user: SessionUser | null;
  affiliationText: string;
  activeTags: PostTagOption[];
  maxTags: number;
  sentiment: ComposerSentiment;
  selectedTags: string[];
  title: string;
  content: string;
  submitting: boolean;
  status: ComposerStatusMessage;
  onSentimentChange: (nextSentiment: ComposerSentiment) => void;
  onToggleTag: (tagId: string) => void;
  onTitleChange: (nextTitle: string) => void;
  onContentChange: (nextContent: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  onClose: () => void;
};

const COMPOSER_SENTIMENTS: ReadonlyArray<{
  value: ComposerSentiment;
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

export function PostComposerDialog({
  dialogRef,
  firstControlRef,
  signInLinkRef,
  user,
  affiliationText,
  activeTags,
  maxTags,
  sentiment,
  selectedTags,
  title,
  content,
  submitting,
  status,
  onSentimentChange,
  onToggleTag,
  onTitleChange,
  onContentChange,
  onSubmit,
  onClose,
}: PostComposerDialogProps): ReactElement {
  function handleDialogClick(event: MouseEvent<HTMLDialogElement>): void {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  const isTitleOverLimit = title.length > 50;
  const isOverLimit = content.length > 2000;

  return (
    <dialog
      ref={dialogRef}
      className="chirpy-dialog max-h-[min(90vh,760px)] w-[90vw] max-w-[600px] overflow-y-auto border-0 bg-transparent p-0"
      id="composer-dialog"
      aria-labelledby="composer-dialog-title"
      aria-describedby="composer-dialog-description"
      onClick={handleDialogClick}
    >
      <div className="flex flex-col gap-[var(--s-4)] rounded-[var(--r-lg)] border border-[var(--line)] bg-bg p-[var(--s-5)] shadow-[0_12px_32px_rgba(0,0,0,0.12)] max-sm:p-[var(--s-4)]">
        <div className="flex items-start justify-between gap-[var(--s-3)]">
          <div className="flex flex-col gap-1">
            <h2
              id="composer-dialog-title"
              className="font-display text-[22px] font-medium leading-[1.2] tracking-[-0.025em] text-ink"
            >
              Share your review
            </h2>
            <p
              className="text-[length:var(--t-small)] leading-[1.45] text-support"
              id="composer-dialog-description"
            >
              Published under your @username and campus. Your email is never shown.
            </p>
          </div>
          <button
            className="inline-flex h-[44px] w-[44px] flex-none cursor-pointer items-center justify-center rounded-[var(--r-sm)] border border-transparent bg-transparent text-support transition-colors duration-150 hover:border-[var(--line)] hover:bg-surface hover:text-ink"
            id="composer-dialog-close"
            type="button"
            aria-label="Close review form"
            onClick={onClose}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
            </svg>
          </button>
        </div>

        {!user ? (
          <div
            className="flex flex-col gap-[var(--s-4)] rounded-[var(--r-md)] border border-[var(--line)] bg-surface p-[var(--s-4)] text-[length:var(--t-small)] leading-[1.5] text-support"
            id="composer-unauth"
          >
            <p>
              Sign in to write a review from your university or vote on reviews.
            </p>
            <Link
              ref={signInLinkRef}
              className="btn btn--primary"
              to="/"
            >
              <span>Sign in to review</span>
              <ArrowIcon />
            </Link>
          </div>
        ) : (
          <form
            className="flex flex-col gap-[var(--s-4)]"
            id="composer-form"
            noValidate
            onSubmit={(event) => {
              void onSubmit(event);
            }}
          >
            <div
              className="flex flex-col gap-0.5 rounded-[var(--r-sm)] border-y border-r border-[var(--line)] border-l-[3px] border-l-accent bg-surface px-[var(--s-4)] py-[var(--s-3)]"
              id="composer-affiliation"
            >
              <span className="text-[length:var(--t-label)] font-medium text-support">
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
                  className="mt-1 text-[length:var(--t-label)] font-medium leading-[1.4] text-mint-ink"
                  id="composer-verification-note"
                  data-state="verified"
                >
                  Verified student · 2× vote weight active
                </p>
              ) : (
                <p
                  className="mt-1 text-[length:var(--t-label)] leading-[1.4] text-support"
                  id="composer-verification-note"
                >
                  Unverified account ·{" "}
                  <Link
                    className="m-link text-ink underline decoration-[var(--line-strong)] underline-offset-4"
                    to="/verify-edu"
                    onClick={onClose}
                  >
                    Verify university email
                  </Link>{" "}
                  for 2× vote weight and campus ratings.
                </p>
              )}
            </div>

            {/* 1-click Sentiment selector */}
            <fieldset className="m-0 flex flex-col gap-[var(--s-2)] border-0 p-0">
              <legend className="mb-[var(--s-2)] text-[length:var(--t-small)] font-medium text-ink">
                Sentiment
              </legend>
              <div
                className="[display:grid] grid-cols-3 gap-[var(--s-2)] max-sm:grid-cols-1"
                id="post-sentiment"
              >
                {COMPOSER_SENTIMENTS.map((option) => {
                  const checked = sentiment === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`relative inline-flex min-h-[36px] cursor-pointer select-none items-center justify-center gap-[var(--s-2)] rounded-[var(--r-btn)] border px-[var(--s-3)] text-[length:var(--t-small)] transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink max-lg:min-h-[44px] ${
                        checked
                          ? "border-ink bg-ink font-medium text-bg"
                          : "border-[var(--line)] bg-bg font-normal text-support hover:border-[var(--line-strong)] hover:text-ink"
                      }`}
                    >
                      <input
                        ref={checked ? firstControlRef : undefined}
                        type="radio"
                        name="sentiment"
                        value={option.value}
                        checked={checked}
                        onChange={() => onSentimentChange(option.value)}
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
            </fieldset>

            {/* Topic tags */}
            <fieldset className="m-0 flex flex-col gap-[var(--s-2)] border-0 p-0">
              <div className="mb-[var(--s-2)] flex items-baseline justify-between gap-[var(--s-2)]">
                <legend className="p-0 text-[length:var(--t-small)] font-medium text-ink">
                  Topics (select 1–{maxTags})
                </legend>
                <span className="text-[length:var(--t-label)] tabular-nums text-support">
                  {selectedTags.length} / {maxTags}
                </span>
              </div>
              <div
                className="flex flex-wrap gap-[var(--s-2)]"
                id="composer-tags-container"
                role="group"
                aria-label="Topic tags"
              >
                {activeTags.length === 0 ? (
                  <span className="text-[length:var(--t-small)] text-support">
                    Loading topics...
                  </span>
                ) : (
                  activeTags.map((tag) => {
                    const checked = selectedTags.includes(tag.tagId);
                    const disabled = !checked && selectedTags.length >= maxTags;
                    return (
                      <label
                        key={tag.tagId}
                        className={`tag-pill-check relative inline-flex min-h-[34px] select-none items-center gap-[var(--s-1)] rounded-[var(--r-btn)] border px-[var(--s-3)] py-[var(--s-1)] text-[length:var(--t-label)] transition-colors duration-150 max-lg:min-h-[44px] ${
                          checked
                            ? "cursor-pointer border-ink bg-ink font-medium text-bg"
                            : disabled
                              ? "cursor-not-allowed border-[var(--line)] bg-surface text-support opacity-55"
                              : "cursor-pointer border-[var(--line)] bg-bg text-support hover:border-[var(--line-strong)] hover:text-ink"
                        }`}
                      >
                        <input
                          type="checkbox"
                          name="tags"
                          value={tag.tagId}
                          checked={checked}
                          disabled={disabled}
                          onChange={() => onToggleTag(tag.tagId)}
                          className="sr-only"
                        />
                        <span>#{tag.name}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </fieldset>

            {/* Review title */}
            <div className="flex flex-col gap-[var(--s-2)]">
              <div className="flex items-baseline justify-between gap-[var(--s-2)]">
                <label
                  htmlFor="post-title"
                  className="text-[length:var(--t-small)] font-medium text-ink"
                >
                  Title
                </label>
                <span
                  className={`text-[length:var(--t-label)] tabular-nums ${
                    isTitleOverLimit ? "text-danger" : "text-support"
                  }`}
                  id="title-char-counter"
                >
                  {title.length} / 50
                </span>
              </div>
              <input
                id="post-title"
                name="title"
                type="text"
                minLength={3}
                maxLength={50}
                required
                aria-invalid={status.state === "error" ? "true" : undefined}
                aria-describedby="composer-status"
                placeholder="Short headline..."
                className="h-[44px] w-full rounded-[var(--r-sm)] border border-[var(--line)] bg-bg px-[var(--s-3)] font-[inherit] text-[length:var(--t-body)] text-ink transition-colors duration-150 placeholder:text-support hover:border-[var(--line-strong)] focus:border-ink"
                value={title}
                onChange={(event) => onTitleChange(event.target.value)}
              />
            </div>

            {/* Review body */}
            <div className="flex flex-col gap-[var(--s-2)]">
              <div className="flex items-baseline justify-between gap-[var(--s-2)]">
                <label
                  htmlFor="post-content"
                  className="text-[length:var(--t-small)] font-medium text-ink"
                >
                  Your review
                </label>
                <span
                  className={`text-[length:var(--t-label)] tabular-nums ${
                    isOverLimit ? "text-danger" : "text-support"
                  }`}
                  id="char-counter"
                >
                  {content.length} / 2000
                </span>
              </div>
              <textarea
                id="post-content"
                name="content"
                rows={5}
                minLength={10}
                maxLength={2000}
                required
                aria-invalid={status.state === "error" ? "true" : undefined}
                aria-describedby="composer-status"
                placeholder="Describe coursework quality, teaching support, facilities, or campus life..."
                className="min-h-[120px] w-full resize-y rounded-[var(--r-sm)] border border-[var(--line)] bg-bg p-[var(--s-3)] font-[inherit] text-[length:var(--t-body)] leading-[1.55] text-ink transition-colors duration-150 placeholder:text-support hover:border-[var(--line-strong)] focus:border-ink"
                value={content}
                onChange={(event) => onContentChange(event.target.value)}
              />
            </div>

            <button
              className="btn btn--primary btn--sm w-full max-lg:h-[44px]"
              id="composer-submit-btn"
              type="submit"
              disabled={submitting}
            >
              <span>{submitting ? "Publishing..." : "Publish review"}</span>
            </button>

            <FormStatus
              id="composer-status"
              message={status.text}
              state={status.state}
            />
          </form>
        )}
      </div>
    </dialog>
  );
}
