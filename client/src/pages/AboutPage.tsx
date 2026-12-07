import { Link } from "react-router-dom";
import { InfoPageLayout, type InfoSectionLink } from "../components/InfoPageLayout";

const SECTIONS: readonly InfoSectionLink[] = [
  { id: "overview", label: "What UniOpinion does" },
  { id: "signals", label: "Posts vs. campus ratings" },
  { id: "verification", label: "Account & student verification" },
  { id: "pseudonymity", label: "Public pseudonymity" },
  { id: "contact", label: "Contact" },
];

export function AboutPage() {
  return (
    <InfoPageLayout
      documentTitle="About UniOpinion — UniOpinion"
      kicker="About UniOpinion"
      title="Honest university reviews, structured by campus experience"
      lead="UniOpinion gives university students one place to share candid campus posts and structured 1 to 5 ratings—while keeping personal email addresses private."
      sections={SECTIONS}
    >
      <section id="overview" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-3">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          What UniOpinion does
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          Choosing or navigating a university often depends on details that brochures never cover:
          how responsive advising is, whether labs are maintained, how fair grading feels, and what
          day-to-day campus life looks like. UniOpinion organizes those firsthand accounts by university,
          department, and evaluation topic.
        </p>
      </section>

      <section id="signals" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-4">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Community posts vs. structured ratings
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          UniOpinion separates open discussion from quantitative scoring so both remain easy to read:
        </p>
        <div className="[display:grid] grid-cols-1 gap-[var(--s-4)] sm:grid-cols-2">
          <div className="rounded-[var(--r-md)] border border-[var(--line)] bg-surface/55 p-[var(--s-5)] space-y-2">
            <h3 className="text-[length:var(--t-body)] font-semibold text-ink">
              Community posts
            </h3>
            <p className="text-[length:var(--t-small)] leading-[1.6] text-muted">
              Any signed-in student can publish firsthand reviews about their registered campus,
              choose a sentiment, attach 1 to 2 topics, and endorse helpful posts from peers.
            </p>
          </div>
          <div className="rounded-[var(--r-md)] border border-[var(--line)] bg-surface/55 p-[var(--s-5)] space-y-2">
            <h3 className="text-[length:var(--t-body)] font-semibold text-ink">
              Structured 1–5 campus ratings
            </h3>
            <p className="text-[length:var(--t-small)] leading-[1.6] text-muted">
              Verified students submit one complete 1 to 5 evaluation across every active campus
              category (such as academics, facilities, administration, and student life).
            </p>
          </div>
        </div>
      </section>

      <section id="verification" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-3">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Account &amp; student verification
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          Verifying your login email proves account ownership; verifying an institutional email
          address (such as a university <span className="mono text-[14px] text-ink">.edu</span> or{" "}
          <span className="mono text-[14px] text-ink">.edu.bd</span> address) proves campus
          affiliation. Sign up with your university email to complete both in one step, or start
          with a personal email and verify your campus later.
        </p>
        <p className="text-[length:var(--t-small)] text-muted">
          Read the full breakdown in{" "}
          <Link
            to="/rules#verification"
            className="font-medium text-ink underline decoration-[var(--line-strong)] underline-offset-4 hover:decoration-ink"
          >
            Verification rules
          </Link>
          .
        </p>
      </section>

      <section id="pseudonymity" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-3">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Public pseudonymity
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          Public posts display your chosen <span className="font-medium text-ink">@username</span>{" "}
          and campus affiliation so students can speak candidly without exposing their email
          address. Internal account links are retained only for ownership, verification eligibility,
          and abuse prevention.
        </p>
      </section>

      <section
        id="contact"
        className="scroll-mt-[calc(var(--nav)+var(--s-5))] rounded-[var(--r-md)] border border-[var(--line)] bg-bg p-[var(--s-5)] space-y-2"
      >
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Contact
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-small)] leading-[1.6] text-muted">
          Need to request a university domain addition, report an issue, or ask a question about
          your account? Reach us at{" "}
          <span className="mono font-medium text-ink">support@uniopinion.example</span>.
        </p>
      </section>
    </InfoPageLayout>
  );
}
