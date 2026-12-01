import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { getCurrentUser, logoutUser, type SessionUser } from "../lib/api";
import { usePageSetup } from "../lib/tasteKit";

export type InfoSectionLink = {
  readonly id: string;
  readonly label: string;
};

type InfoPageLayoutProps = {
  documentTitle: string;
  kicker: string;
  title: string;
  lead: string;
  meta?: string;
  sections: readonly InfoSectionLink[];
  children: ReactNode;
};

export function InfoPageLayout({
  documentTitle,
  kicker,
  title,
  lead,
  meta,
  sections,
  children,
}: InfoPageLayoutProps) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const { hash } = useLocation();

  usePageSetup(documentTitle);

  useEffect(() => {
    let cancelled = false;

    void getCurrentUser()
      .then((currentUser) => {
        if (!cancelled) {
          setUser(currentUser);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setUser(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }

    const targetId = hash.replace(/^#/, "");
    if (!targetId) return;

    const targetEl = document.getElementById(targetId);
    if (targetEl && typeof targetEl.scrollIntoView === "function") {
      targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [hash]);

  async function handleLogout(): Promise<void> {
    await logoutUser();
    setUser(null);
  }

  return (
    <>
      <Navbar
        skipHref="#info-main"
        user={user}
        showSessionActions
        onLogout={handleLogout}
      />

      <main id="info-main" className="pt-[var(--nav)]">
        <section
          className="page-section page-section--full"
          data-enter=""
          aria-labelledby="info-page-title"
        >
          <div className="wrap">
            <div className="py-[var(--s-7)] max-sm:py-[var(--s-5)]">
              <div className="[display:grid] grid-cols-1 gap-y-[var(--s-6)] lg:grid-cols-12 lg:gap-x-[var(--gutter)]">
                <aside
                  className="lg:col-span-3"
                  aria-label="Page sections"
                >
                  <div className="rounded-[var(--r-md)] border border-[var(--line)] bg-surface/55 p-[var(--s-4)] lg:sticky lg:top-[calc(var(--nav)+var(--s-5))] lg:rounded-none lg:border-0 lg:border-r lg:bg-transparent lg:p-0 lg:pr-[var(--s-5)]">
                    <p className="text-[length:var(--t-label)] font-semibold text-ink">
                      On this page
                    </p>
                    <ul className="mt-[var(--s-3)] flex flex-wrap gap-x-[var(--s-4)] gap-y-1 lg:flex-col lg:gap-y-1.5">
                      {sections.map((section) => (
                        <li key={section.id}>
                          <a
                            href={`#${section.id}`}
                            className="inline-flex min-h-[44px] items-center text-[length:var(--t-label)] font-medium text-muted no-underline transition-colors hover:text-ink focus-visible:text-ink lg:min-h-[32px]"
                          >
                            {section.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </aside>

                <article className="min-w-0 lg:col-span-8 lg:col-start-5">
                  <header className="border-b border-[var(--line)] pb-[var(--s-6)]">
                    <div className="flex flex-wrap items-center gap-x-[var(--s-3)] gap-y-1">
                      <span className="mono text-[length:var(--t-label)] text-muted">
                        {kicker}
                      </span>
                      {meta ? (
                        <span className="text-[length:var(--t-label)] text-muted">
                          · {meta}
                        </span>
                      ) : null}
                    </div>
                    <h1
                      id="info-page-title"
                      className="mt-[var(--s-3)] max-w-[22ch] font-display text-[clamp(30px,3.2vw,44px)] font-medium leading-[1.1] tracking-[-0.035em] text-ink"
                    >
                      {title}
                    </h1>
                    <p className="mt-[var(--s-4)] max-w-[62ch] text-[length:var(--t-lead)] leading-[1.5] text-muted">
                      {lead}
                    </p>
                  </header>

                  <div className="mt-[var(--s-6)] flex flex-col gap-[var(--s-7)]">
                    {children}
                  </div>
                </article>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
