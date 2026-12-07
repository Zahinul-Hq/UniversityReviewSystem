import { useState, type ReactElement } from "react";

export type PostingRuleIconKey = "campus" | "respect" | "honest" | "limits";

export type PostingRuleItem = {
  readonly id: string;
  readonly icon: PostingRuleIconKey;
  readonly title: string;
  readonly short: string;
  readonly detail: string;
};

/**
 * Authoritative list of community posting guidelines shown on /write-review.
 * Edit this array to customize, reorder, or expand UniOpinion's posting rules.
 */
export const POSTING_RULES: readonly PostingRuleItem[] = [
  {
    id: "campus",
    icon: "campus",
    title: "Firsthand campus experience",
    short: "Write from your own university and department experience.",
    detail:
      "Share concrete details about courses, labs, advising, or campus life at your registered university.",
  },
  {
    id: "respect",
    icon: "respect",
    title: "No harassment or private info",
    short: "No personal attacks, phone numbers, or private details.",
    detail:
      "Never post personal contact details, private info, or attacks targeting named individuals.",
  },
  {
    id: "honest",
    icon: "honest",
    title: "Accurate and spam-free",
    short: "No ads, spam, off-topic content, or false claims.",
    detail:
      "Avoid promotions, off-topic posts, or fabricated claims. Peers can report reviews for moderation.",
  },
  {
    id: "limits",
    icon: "limits",
    title: "Format and posting limits",
    short: "1–2 topics · 3–50 title · 10–2,000 chars · up to 10/hr.",
    detail:
      "Pick a sentiment and 1–2 topics, 3–50 char title, and 10–2,000 char review. Limit 10 posts per hour.",
  },
];

function RuleIcon({ kind }: { kind: PostingRuleIconKey }): ReactElement {
  switch (kind) {
    case "campus":
      return (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M22 10 12 5 2 10l10 5 10-5Z" />
          <path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
        </svg>
      );
    case "respect":
      return (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "honest":
      return (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </svg>
      );
    case "limits":
      return (
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 6h16" />
          <path d="M4 12h10" />
          <path d="M4 18h14" />
        </svg>
      );
  }
}

/**
 * Pure-white right column shown at tablet & desktop widths (>= 768px).
 * Uses monochrome outline icons instead of numbered steps so guidelines stay
 * visually distinct from onboarding and rating flows.
 */
export function PostingRulesAside(): ReactElement {
  return (
    <aside
      className="hidden min-w-0 bg-bg md:block md:border-l md:border-[var(--line)] md:pl-[var(--s-5)] lg:pl-[var(--s-6)] xl:pl-[var(--s-7)]"
      aria-labelledby="aside-posting-rules-title"
    >
      <div className="flex flex-col gap-[var(--s-4)]">
        <div className="flex flex-col gap-1">
          <h2
            id="aside-posting-rules-title"
            className="font-display text-[17px] font-medium leading-[1.25] tracking-[-0.02em] text-ink"
          >
            Posting rules
          </h2>
          <p className="text-[length:var(--t-label)] leading-[1.5] text-support">
            Follow these guidelines so reviews stay useful and safe for students.
          </p>
        </div>

        <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
          {POSTING_RULES.map((rule) => (
            <li
              key={rule.id}
              className="flex items-start gap-[var(--s-3)] py-[var(--s-3)]"
            >
              <span className="mt-0.5 inline-flex h-7 w-7 flex-none items-center justify-center rounded-[var(--r-sm)] border border-[var(--line)] bg-surface/65 text-ink">
                <RuleIcon kind={rule.icon} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[length:var(--t-small)] font-semibold leading-[1.35] text-ink">
                  {rule.title}
                </span>
                <p className="text-[length:var(--t-label)] leading-[1.5] text-support">
                  {rule.detail}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-1 border-t border-[var(--line)] pt-[var(--s-4)]">
          <span className="text-[length:var(--t-label)] font-semibold text-ink">
            Public identity
          </span>
          <p className="text-[length:var(--t-label)] leading-[1.5] text-support">
            Posts display your{" "}
            <span className="font-medium text-ink">@username</span> and campus
            affiliation. Your email address is never shown.
          </p>
        </div>
      </div>
    </aside>
  );
}

/**
 * Compact pure-white panel shown below 768px (mobile and narrow windows).
 * Starts open by default so every user sees the rules immediately, with an
 * accessible Hide / Show toggle once read.
 */
export function PostingRulesCompact(): ReactElement {
  const [open, setOpen] = useState(true);

  return (
    <section
      className="rounded-[var(--r-md)] border border-[var(--line)] bg-bg md:hidden"
      aria-labelledby="compact-posting-rules-title"
    >
      <div
        className={`flex items-center justify-between gap-[var(--s-3)] px-[var(--s-4)] py-1.5 ${
          open ? "border-b border-[var(--line)]" : ""
        }`}
      >
        <div className="flex items-center gap-[var(--s-2)]">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="flex-none text-ink"
          >
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
          <h2
            id="compact-posting-rules-title"
            className="font-sans text-[length:var(--t-small)] font-semibold leading-[1.3] text-ink"
          >
            Posting rules
          </h2>
        </div>

        <button
          type="button"
          id="toggle-compact-rules"
          aria-expanded={open}
          aria-controls="compact-posting-rules-list"
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-end border-0 bg-transparent px-1 text-[length:var(--t-label)] font-medium text-ink underline decoration-[var(--line-strong)] underline-offset-4 transition-colors hover:decoration-ink"
        >
          {open ? "Hide" : "Show"}
        </button>
      </div>

      <div id="compact-posting-rules-list" hidden={!open}>
        <ul className="divide-y divide-[var(--line)] px-[var(--s-4)]">
          {POSTING_RULES.map((rule) => (
            <li
              key={rule.id}
              className="flex items-start gap-[var(--s-2)] py-2.5 text-[length:var(--t-label)] leading-[1.45]"
            >
              <span className="mt-0.5 flex-none text-ink opacity-80">
                <RuleIcon kind={rule.icon} />
              </span>
              <span className="min-w-0 text-support">
                <strong className="font-semibold text-ink">{rule.title}.</strong>{" "}
                {rule.short}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
