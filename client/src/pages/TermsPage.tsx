import { Link } from "react-router-dom";
import { InfoPageLayout, type InfoSectionLink } from "../components/InfoPageLayout";

const SECTIONS: readonly InfoSectionLink[] = [
  { id: "accounts", label: "Accounts & eligibility" },
  { id: "affiliation", label: "Campus affiliation & verification" },
  { id: "content", label: "User content & acceptable use" },
  { id: "moderation", label: "Moderation & enforcement" },
  { id: "disclaimers", label: "Disclaimers & contact" },
];

export function TermsPage() {
  return (
    <InfoPageLayout
      documentTitle="Terms of Service — UniOpinion"
      kicker="Legal"
      meta="Effective 2026"
      title="Terms of service"
      lead="The ground rules for creating an account, verifying student status, publishing campus reviews, and using UniOpinion responsibly."
      sections={SECTIONS}
    >
      <section id="accounts" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-3">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Accounts &amp; eligibility
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          You must register an account and verify your email address before posting, endorsing, or
          submitting university ratings. You are responsible for keeping your password confidential
          and for all activity under your account. Creating multiple accounts to manipulate votes or
          ratings is prohibited.
        </p>
      </section>

      <section id="affiliation" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-3">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Campus affiliation &amp; verification
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          During onboarding, you select one university and one department. That choice is permanent
          through ordinary profile settings so reviews stay tied to a real campus affiliation. When
          verifying student status, you must use your own base institutional email address without{" "}
          <span className="mono text-[14px] text-ink">+</span> aliases.
        </p>
      </section>

      <section id="content" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-3">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          User content &amp; acceptable use
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          You retain ownership of the reviews you write and grant UniOpinion a non-exclusive license to
          display, format, and moderate them on the platform. You agree not to post content that
          violates our{" "}
          <Link
            to="/rules"
            className="font-medium text-ink underline decoration-[var(--line-strong)] underline-offset-4 hover:decoration-ink"
          >
            Community rules
          </Link>
          , including personal attacks, doxxing, private phone numbers or addresses, spam,
          advertisements, or knowingly false claims.
        </p>
      </section>

      <section id="moderation" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-3">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Moderation &amp; enforcement
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          UniOpinion may review reported posts, remove content that breaks these terms, enforce rate
          limits, or suspend accounts involved in abuse, harassment, or rating manipulation.
        </p>
      </section>

      <section
        id="disclaimers"
        className="scroll-mt-[calc(var(--nav)+var(--s-5))] rounded-[var(--r-md)] border border-[var(--line)] bg-bg p-[var(--s-5)] space-y-2"
      >
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Disclaimers &amp; contact
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-small)] leading-[1.6] text-muted">
          Reviews and ratings reflect the personal opinions of individual students and are not
          endorsed by UniOpinion or any university. Questions about these terms can be sent to{" "}
          <span className="mono font-medium text-ink">support@uniopinion.example</span>.
        </p>
      </section>
    </InfoPageLayout>
  );
}
