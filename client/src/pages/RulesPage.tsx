import { Link } from "react-router-dom";
import { InfoPageLayout, type InfoSectionLink } from "../components/InfoPageLayout";
import { POSTING_RULES } from "../components/PostingRulesPanel";

const SECTIONS: readonly InfoSectionLink[] = [
  { id: "posting", label: "Posting guidelines" },
  { id: "verification", label: "Verification rules" },
  { id: "endorsements", label: "Endorsement weights" },
  { id: "moderation", label: "Reporting & moderation" },
];

export function RulesPage() {
  return (
    <InfoPageLayout
      documentTitle="Community & Verification Rules — UniOpinion"
      kicker="Guidelines"
      title="Community & verification rules"
      lead="Standards that keep campus reviews firsthand, respectful, and trustworthy—and how account verification differs from verified university affiliation."
      sections={SECTIONS}
    >
      <section id="posting" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-4">
        <div className="space-y-1.5">
          <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
            Posting guidelines
          </h2>
          <p className="max-w-[65ch] text-[length:var(--t-small)] leading-[1.6] text-muted">
            Every community post published on UniOpinion must follow these core rules:
          </p>
        </div>

        <ul className="divide-y divide-[var(--line)] rounded-[var(--r-md)] border border-[var(--line)] bg-bg">
          {POSTING_RULES.map((rule, index) => (
            <li
              key={rule.id}
              className="flex items-start gap-[var(--s-4)] p-[var(--s-4)] sm:p-[var(--s-5)]"
            >
              <span className="mono inline-flex h-7 min-w-[34px] flex-none items-center justify-center rounded-[var(--r-sm)] border border-[var(--line)] bg-surface px-1.5 text-[13px] font-medium text-ink">
                0{index + 1}
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="text-[length:var(--t-body)] font-semibold leading-[1.35] text-ink">
                  {rule.title}
                </h3>
                <p className="text-[length:var(--t-small)] leading-[1.6] text-muted">
                  {rule.detail}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section id="verification" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-4">
        <div className="space-y-1.5">
          <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
            Verification rules
          </h2>
          <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
            Account email verification and university affiliation verification are separate steps.
            Registering with a personal email lets you post and vote, while verifying an
            institutional email (such as an official{" "}
            <span className="mono text-[14px] text-ink">.edu</span> or{" "}
            <span className="mono text-[14px] text-ink">.edu.bd</span> address) unlocks verified
            student status. Institutional email{" "}
            <span className="mono text-[14px] text-ink">+</span> aliases are not permitted.
          </p>
        </div>

        <div className="[display:grid] grid-cols-1 gap-[var(--s-5)] md:grid-cols-2">
          <div className="rounded-[var(--r-md)] border border-[var(--line)] bg-bg p-[var(--s-5)] space-y-3">
            <h3 className="text-[length:var(--t-body)] font-semibold text-ink">
              Account email and profile
            </h3>
            <ul className="rows">
              <li>
                <span className="rows__name">Public identity</span>
                <span className="rows__value">@username only</span>
              </li>
              <li>
                <span className="rows__name">Community posts</span>
                <span className="rows__value">1 to 2 topics</span>
              </li>
              <li>
                <span className="rows__name">Post endorsements</span>
                <span className="rows__value">1x vote weight</span>
              </li>
            </ul>
          </div>

          <div className="rounded-[var(--r-md)] border border-[color-mix(in_oklab,#1c6b43_30%,var(--line))] bg-[color-mix(in_oklab,var(--p-accent)_16%,var(--p-bg))] p-[var(--s-5)] space-y-3">
            <h3 className="text-[length:var(--t-body)] font-semibold text-mint-ink">
              Verified university affiliation
            </h3>
            <ul className="rows">
              <li>
                <span className="rows__name">Structured campus review</span>
                <span className="rows__value">1 to 5 per category</span>
              </li>
              <li>
                <span className="rows__name">Submissions per student</span>
                <span className="rows__value">1 review (editable)</span>
              </li>
              <li>
                <span className="rows__name">Post endorsements</span>
                <span className="rows__value">2x vote weight</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section id="endorsements" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-3">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Endorsement weights
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          Signed-in students can endorse community posts they find accurate and useful. Unverified
          accounts contribute a standard <span className="font-medium text-ink">1x</span> weight,
          while verified student endorsements carry{" "}
          <span className="font-medium text-ink">2x</span> weight so feedback confirmed by current
          campus members surfaces first.
        </p>
      </section>

      <section id="moderation" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-3">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Reporting &amp; moderation
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          If you see a review that includes personal contact details, targeted harassment,
          advertisements, or fabricated claims, use the report action on the post card. Moderators
          review reported items and may remove violating content or restrict accounts that repeat
          violations.
        </p>
        <p className="text-[length:var(--t-small)] text-muted">
          See also our{" "}
          <Link
            to="/terms"
            className="font-medium text-ink underline decoration-[var(--line-strong)] underline-offset-4 hover:decoration-ink"
          >
            Terms of service
          </Link>{" "}
          and{" "}
          <Link
            to="/privacy"
            className="font-medium text-ink underline decoration-[var(--line-strong)] underline-offset-4 hover:decoration-ink"
          >
            Privacy policy
          </Link>
          .
        </p>
      </section>
    </InfoPageLayout>
  );
}
