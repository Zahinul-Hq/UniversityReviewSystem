import { InfoPageLayout, type InfoSectionLink } from "../components/InfoPageLayout";

const SECTIONS: readonly InfoSectionLink[] = [
  { id: "collection", label: "Information we collect" },
  { id: "pseudonymity", label: "Public vs. private data" },
  { id: "security", label: "Sessions & security" },
  { id: "retention", label: "Data retention & rights" },
  { id: "contact", label: "Privacy contact" },
];

export function PrivacyPage() {
  return (
    <InfoPageLayout
      documentTitle="Privacy Policy — UniOpinion"
      kicker="Legal"
      meta="Effective 2026"
      title="Privacy policy"
      lead="How UniOpinion collects, protects, and uses your account information, institutional verification email, and student contributions."
      sections={SECTIONS}
    >
      <section id="collection" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-3">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Information we collect
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          When you create and use a UniOpinion account, we store only the information needed to operate
          authentication, campus verification, and reviews:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-[length:var(--t-small)] leading-[1.6] text-muted max-w-[65ch]">
          <li>
            <strong className="font-semibold text-ink">Account credentials:</strong> your primary
            email address and a securely hashed password (never stored in plaintext).
          </li>
          <li>
            <strong className="font-semibold text-ink">Profile &amp; campus affiliation:</strong>{" "}
            your chosen <span className="font-medium text-ink">@username</span>, selected
            university, and department.
          </li>
          <li>
            <strong className="font-semibold text-ink">University verification email:</strong> if
            you verify student status, your institutional email address and verification timestamp.
          </li>
          <li>
            <strong className="font-semibold text-ink">User contributions:</strong> community
            posts, structured 1–5 campus ratings, endorsements, and moderation reports you submit.
          </li>
        </ul>
      </section>

      <section id="pseudonymity" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-3">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Public vs. private data
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          Community posts show your pseudonymous{" "}
          <span className="font-medium text-ink">@username</span> and university/department
          affiliation. Your primary email address and institutional verification email are never
          displayed publicly on posts, profiles, or university rating pages.
        </p>
      </section>

      <section id="security" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-3">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Sessions &amp; security
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          UniOpinion uses strictly necessary server-backed session cookies to keep you signed in and
          protect state-changing requests. Passwords are hashed using Argon2id, and email
          verification or password reset links expire automatically. We do not sell personal data or
          embed third-party advertising trackers.
        </p>
      </section>

      <section id="retention" className="scroll-mt-[calc(var(--nav)+var(--s-5))] space-y-3">
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Data retention &amp; rights
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-body)] leading-[1.65] text-muted">
          We retain your account record while your account remains active so we can enforce
          one-review-per-student limits, preserve post ownership, and prevent abuse. You can edit or
          delete your own community posts from your profile at any time, or contact us to request
          account deletion.
        </p>
      </section>

      <section
        id="contact"
        className="scroll-mt-[calc(var(--nav)+var(--s-5))] rounded-[var(--r-md)] border border-[var(--line)] bg-bg p-[var(--s-5)] space-y-2"
      >
        <h2 className="font-display text-[length:var(--t-h3)] font-medium tracking-[-0.02em] text-ink">
          Privacy contact
        </h2>
        <p className="max-w-[65ch] text-[length:var(--t-small)] leading-[1.6] text-muted">
          For privacy questions or data deletion requests, email{" "}
          <span className="mono font-medium text-ink">support@uniopinion.example</span>.
        </p>
      </section>
    </InfoPageLayout>
  );
}
