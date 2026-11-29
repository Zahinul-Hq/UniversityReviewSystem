import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { Footer } from "../components/Footer";
import { type StatusState } from "../components/FormField";
import { Navbar } from "../components/Navbar";
import {
  getCurrentUser,
  redirectIfProfileIncomplete,
  type SessionUser,
} from "../lib/api";
import { usePageSetup } from "../lib/tasteKit";
import { LoginForm } from "./LoginForm";
import { SignupForm } from "./SignupForm";

type AuthMode = "login" | "signup";

export function AuthPage() {
  const [mode, setMode] = useState<AuthMode>(() =>
    typeof window !== "undefined" && window.location.hash === "#signup"
      ? "signup"
      : "login",
  );
  const [loginBanner, setLoginBanner] = useState<{
    message: string;
    state: StatusState;
  } | null>(null);
  const [focusLoginSignal, setFocusLoginSignal] = useState(0);
  const [focusSignupSignal, setFocusSignupSignal] = useState(0);

  const loginTabRef = useRef<HTMLButtonElement>(null);
  const signupTabRef = useRef<HTMLButtonElement>(null);

  const redirectAuthenticatedUser = useCallback((user: SessionUser) => {
    if (redirectIfProfileIncomplete(user)) return;
    window.location.replace("/posts");
  }, []);

  const openSignupMode = useCallback((scrollAndFocus = true) => {
    setMode("signup");
    if (scrollAndFocus) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      setFocusSignupSignal((n) => n + 1);
    }
  }, []);

  usePageSetup("Chirpy: university reviews for students");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("reset") === "success") {
      params.delete("reset");
      const query = params.toString();
      const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
      window.history.replaceState(null, "", nextUrl);
      setLoginBanner({
        message: "Your password has been reset. Sign in with your new password.",
        state: "success",
      });
      setFocusLoginSignal((n) => n + 1);
    }

    const syncHashMode = () => {
      if (window.location.hash === "#signup") {
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.search}`,
        );
        openSignupMode(true);
      }
    };

    syncHashMode();
    window.addEventListener("hashchange", syncHashMode);
    return () => window.removeEventListener("hashchange", syncHashMode);
  }, [openSignupMode]);

  useEffect(() => {
    let cancelled = false;

    void getCurrentUser()
      .then((user) => {
        if (!cancelled && user) {
          redirectAuthenticatedUser(user);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoginBanner({
            message: "Account status could not be checked.",
            state: "error",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [redirectAuthenticatedUser]);

  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === "ArrowRight" || event.key === "End") {
      event.preventDefault();
      setMode("signup");
      signupTabRef.current?.focus();
    } else if (event.key === "ArrowLeft" || event.key === "Home") {
      event.preventDefault();
      setMode("login");
      loginTabRef.current?.focus();
    }
  }

  function handleFooterSignupClick(event: MouseEvent<HTMLAnchorElement>): void {
    event.preventDefault();
    openSignupMode(true);
  }

  const isSignup = mode === "signup";

  return (
    <>
      <Navbar skipHref="#top" />

      <main id="top">
        <section
          className="hero account-hero"
          data-enter=""
          aria-labelledby="account-h"
        >
          <div className="wrap">
            <div className="hero-text grid account-hero__grid items-start gap-y-8">
              <div className="hero-copy span-5 flex h-auto flex-col">
                <div
                  className="account-aside flex flex-col"
                  id="login-aside"
                  hidden={isSignup}
                >
                  <p className="hero-notice">
                    1 account across reviews, votes, and campus ratings
                  </p>
                  <h1 className="mt-4" id="account-h">
                    University reviews for students
                  </h1>
                  <p className="hero__lead mt-6 max-w-[40ch] text-muted">
                    Sign in with your username or email to publish campus posts,
                    endorse reviews, and rate your university.
                  </p>
                  <ul
                    className="onboarding-steps onboarding-steps--hide-mobile onboarding-steps--login mt-8 flex flex-col max-lg:mt-6"
                    aria-label="Account capabilities"
                  >
                    <li className="flex items-start gap-3 border-t border-[var(--line)] py-3">
                      <span className="flex w-[44px] shrink-0" aria-hidden="true">
                        <span className="inline-flex h-[30px] min-w-[36px] items-center justify-center rounded-sm border border-[var(--line)] bg-surface px-1.5 text-[13px] font-medium text-ink">
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 16 16"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M8 2.5 3.2 4.5v3.4c0 3 2 5 4.8 5.8 2.8-.8 4.8-2.8 4.8-5.8V4.5L8 2.5Z" />
                            <path d="M6.1 8.1 7.4 9.4 10.1 6.7" />
                          </svg>
                        </span>
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-[16px] font-medium leading-[1.35] text-ink">
                          Pseudonymous campus posts
                        </span>
                        <span className="text-[14px] leading-[1.45] text-muted">
                          Posts show your @username while your email stays private.
                        </span>
                      </div>
                    </li>
                    <li className="flex items-start gap-3 border-t border-[var(--line)] py-3">
                      <span className="flex w-[44px] shrink-0">
                        <span className="mono inline-flex h-[30px] min-w-[36px] items-center justify-center rounded-sm border border-[var(--line)] bg-surface px-1.5 text-[13px] font-medium text-ink">
                          1–5
                        </span>
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-[16px] font-medium leading-[1.35] text-ink">
                          Structured campus ratings
                        </span>
                        <span className="text-[14px] leading-[1.45] text-muted">
                          Verified students submit 1 review across every category.
                        </span>
                      </div>
                    </li>
                    <li className="flex items-start gap-3 border-y border-[var(--line)] py-3">
                      <span className="flex w-[44px] shrink-0">
                        <span className="mono inline-flex h-[30px] min-w-[36px] items-center justify-center rounded-sm border border-[var(--line)] bg-surface px-1.5 text-[13px] font-medium text-ink">
                          2x
                        </span>
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-[16px] font-medium leading-[1.35] text-ink">
                          Verified vote weight
                        </span>
                        <span className="text-[14px] leading-[1.45] text-muted">
                          Verified student endorsements count double in scores.
                        </span>
                      </div>
                    </li>
                  </ul>
                </div>

                <div
                  className="account-aside flex flex-col"
                  id="signup-aside"
                  hidden={!isSignup}
                >
                  <p className="hero-notice">
                    1 step with university email · or verify later
                  </p>
                  <p className="account-aside__display mt-4" aria-hidden="true">
                    University reviews for students
                  </p>
                  <p className="hero__lead mt-6 max-w-[40ch] text-muted">
                    Use your university email to verify both your account and
                    student affiliation in one step — or sign up with a personal
                    email and verify your campus anytime later.
                  </p>
                  <ol
                    className="onboarding-steps onboarding-steps--hide-mobile mt-8 flex flex-col max-lg:mt-6"
                    aria-label="Account setup steps"
                  >
                    <li className="flex items-start gap-3 border-t border-[var(--line)] py-3">
                      <span className="flex w-[44px] shrink-0">
                        <span className="mono inline-flex h-[30px] min-w-[36px] items-center justify-center rounded-sm bg-accent px-1.5 text-[13px] font-medium text-accent-ink">
                          01
                        </span>
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-[16px] font-medium leading-[1.35] text-ink">
                          Register your email
                        </span>
                        <span className="text-[14px] leading-[1.45] text-muted">
                          University email recommended for instant verification.
                        </span>
                      </div>
                    </li>
                    <li className="flex items-start gap-3 border-t border-[var(--line)] py-3">
                      <span className="flex w-[44px] shrink-0">
                        <span className="mono inline-flex h-[30px] min-w-[36px] items-center justify-center rounded-sm bg-surface px-1.5 text-[13px] font-medium text-muted">
                          02
                        </span>
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-[16px] font-medium leading-[1.35] text-ink">
                          Open your inbox
                        </span>
                        <span className="text-[14px] leading-[1.45] text-muted">
                          Link expires after 30 minutes.
                        </span>
                      </div>
                    </li>
                    <li className="flex items-start gap-3 border-y border-[var(--line)] py-3">
                      <span className="flex w-[44px] shrink-0">
                        <span className="mono inline-flex h-[30px] min-w-[36px] items-center justify-center rounded-sm bg-surface px-1.5 text-[13px] font-medium text-muted">
                          03
                        </span>
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-[16px] font-medium leading-[1.35] text-ink">
                          Verify and set profile
                        </span>
                        <span className="text-[14px] leading-[1.45] text-muted">
                          Campus auto-locks for edu emails; choices are permanent.
                        </span>
                      </div>
                    </li>
                  </ol>
                </div>
              </div>

              <div
                className="account-panel span-6 start-7 w-full self-start rounded-lg border border-[var(--line)] bg-bg p-[clamp(24px,3vw,40px)] max-sm:p-6"
                id="account-panel"
                data-enter-media
              >
                <div id="auth-workspace">
                  <div className="account-auth__head flex flex-col gap-1">
                    <h2 id="account-panel-title">
                      {isSignup ? "Create your account" : "Sign in to your account"}
                    </h2>
                    <p
                      className="text-[14px] leading-[1.45] text-muted"
                      id="account-panel-sub"
                    >
                      {isSignup
                        ? "Use your university email for 1-step verification, or a personal email."
                        : "Use your username, personal email, or verified university email."}
                    </p>
                  </div>

                  <div
                    className="tabs account-tabs"
                    role="tablist"
                    aria-label="Account mode"
                    onKeyDown={handleTabKeyDown}
                  >
                    <button
                      ref={loginTabRef}
                      className="tab"
                      id="login-tab"
                      type="button"
                      role="tab"
                      aria-selected={!isSignup}
                      aria-controls="login-panel login-aside"
                      tabIndex={isSignup ? -1 : 0}
                      onClick={() => setMode("login")}
                    >
                      Log in
                    </button>
                    <button
                      ref={signupTabRef}
                      className="tab"
                      id="signup-tab"
                      type="button"
                      role="tab"
                      aria-selected={isSignup}
                      aria-controls="signup-panel signup-aside"
                      tabIndex={isSignup ? 0 : -1}
                      onClick={() => setMode("signup")}
                    >
                      Create account
                    </button>
                  </div>

                  <div
                    className="pt-6"
                    id="login-panel"
                    role="tabpanel"
                    aria-labelledby="login-tab"
                    hidden={isSignup}
                  >
                    <LoginForm
                      externalStatus={loginBanner}
                      focusIdentifierSignal={focusLoginSignal}
                      onSuccess={redirectAuthenticatedUser}
                    />
                  </div>

                  <div
                    className="pt-6"
                    id="signup-panel"
                    role="tabpanel"
                    aria-labelledby="signup-tab"
                    hidden={!isSignup}
                  >
                    <SignupForm
                      active={isSignup}
                      focusEmailSignal={focusSignupSignal}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          className="section statement account-statement"
          id="verification"
          data-moment="word-highlight"
          aria-labelledby="verification-h"
        >
          <div className="wrap">
            <div className="section-head">
              <h2 id="verification-h">
                One step with university email, or verify later
              </h2>
            </div>
            <p className="mo-wh__text">
              Sign up with your institutional email to unlock everything in one
              step, or start with a personal email and verify your campus anytime
              to submit 1 to 5 scores as a verified <strong>student</strong>.
            </p>
            <div className="grid gap-y-8">
              <div className="span-6 account-rule flex flex-col gap-4">
                <h3>Account email and profile</h3>
                <ul className="rows">
                  <li>
                    <span className="rows__name">Public anonymity</span>
                    <span className="rows__value">Author hidden</span>
                  </li>
                  <li>
                    <span className="rows__name">Community posts</span>
                    <span className="rows__value">Up to 5 tags</span>
                  </li>
                  <li>
                    <span className="rows__name">Post endorsements</span>
                    <span className="rows__value">1x vote weight</span>
                  </li>
                </ul>
              </div>
              <div className="span-6 start-7 account-rule flex flex-col gap-4">
                <h3>Verified university affiliation</h3>
                <ul className="rows">
                  <li>
                    <span className="rows__name">Structured campus review</span>
                    <span className="rows__value">1 to 5 per tag</span>
                  </li>
                  <li>
                    <span className="rows__name">Submissions per student</span>
                    <span className="rows__value">1 review</span>
                  </li>
                  <li>
                    <span className="rows__name">Post endorsements</span>
                    <span className="rows__value">2x vote weight</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer
        heading="Create your student account"
        lead="Register with email and password, confirm your link, and select your campus once."
        ctaLabel="Create account"
        ctaTo="#account-panel"
        ctaId="footer-signup-link"
        onCtaClick={handleFooterSignupClick}
        isAuthPage
      />
    </>
  );
}
