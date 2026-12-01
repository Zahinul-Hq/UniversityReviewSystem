import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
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

const REGISTRATION_STEPS = [
  {
    num: "01",
    title: "Register your email",
    detail: "University email recommended for instant verification.",
    active: true,
  },
  {
    num: "02",
    title: "Open your inbox",
    detail: "Link expires after 30 minutes.",
    active: false,
  },
  {
    num: "03",
    title: "Verify and set profile",
    detail: "Campus auto-locks for edu emails; choices are permanent.",
    active: false,
  },
] as const;

export function AuthPage() {
  const [mode, setMode] = useState<AuthMode>(() =>
    typeof window !== "undefined" && window.location.hash === "#signup"
      ? "signup"
      : "login",
  );
  const [mobileStepsOpen, setMobileStepsOpen] = useState(false);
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
            <div className="hero-text grid account-hero__grid items-start gap-y-8 max-sm:gap-y-4">
              <div className="hero-copy span-5 flex h-auto flex-col">
                <p className="hero-notice max-sm:hidden">
                  {isSignup
                    ? "1 step with university email · or verify later"
                    : "1 account across reviews, votes, and campus ratings"}
                </p>
                <h1 className="mt-4 max-sm:mt-0" id="account-h">
                  University reviews for students
                </h1>
                <p className="hero__lead mt-6 max-w-[40ch] text-muted max-sm:hidden">
                  {isSignup
                    ? "Use your university email to verify both your account and student affiliation in one step — or sign up with a personal email and verify your campus anytime later."
                    : "Sign in with your username or email to publish campus posts, endorse reviews, and rate your university."}
                </p>

                <div
                  className="account-aside flex flex-col"
                  id="login-aside"
                  hidden={isSignup}
                >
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
                  <ol
                    className="onboarding-steps onboarding-steps--hide-mobile mt-8 flex flex-col max-lg:mt-6"
                    aria-label="Account setup steps"
                  >
                    {REGISTRATION_STEPS.map((step, index) => (
                      <li
                        key={step.num}
                        className={`flex items-start gap-3 border-t border-[var(--line)] py-3 ${
                          index === REGISTRATION_STEPS.length - 1 ? "border-b" : ""
                        }`}
                      >
                        <span className="flex w-[44px] shrink-0">
                          <span
                            className={`mono inline-flex h-[30px] min-w-[36px] items-center justify-center rounded-sm px-1.5 text-[13px] font-medium ${
                              step.active
                                ? "bg-accent text-accent-ink"
                                : "bg-surface text-muted"
                            }`}
                          >
                            {step.num}
                          </span>
                        </span>
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="text-[16px] font-medium leading-[1.35] text-ink">
                            {step.title}
                          </span>
                          <span className="text-[14px] leading-[1.45] text-muted">
                            {step.detail}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>

                  <section
                    className="mt-3 rounded-[var(--r-md)] border border-[var(--line)] bg-bg sm:hidden"
                    aria-labelledby="mobile-registration-steps-title"
                  >
                    <div
                      className={`flex items-center justify-between gap-[var(--s-3)] px-[var(--s-4)] py-1 ${
                        mobileStepsOpen ? "border-b border-[var(--line)]" : ""
                      }`}
                    >
                      <div className="flex items-center gap-[var(--s-2)]">
                        <span className="mono inline-flex items-center rounded-[var(--r-sm)] bg-accent px-2 py-0.5 text-[12px] font-medium text-mint-ink">
                          3 steps
                        </span>
                        <h2
                          id="mobile-registration-steps-title"
                          className="font-sans text-[length:var(--t-small)] font-semibold leading-[1.3] text-ink"
                        >
                          Registration steps
                        </h2>
                      </div>
                      <button
                        type="button"
                        id="toggle-mobile-registration-steps"
                        aria-expanded={mobileStepsOpen}
                        aria-controls="mobile-registration-steps-list"
                        onClick={() => setMobileStepsOpen((prev) => !prev)}
                        className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-end border-0 bg-transparent px-1 text-[length:var(--t-label)] font-medium text-ink underline decoration-[var(--line-strong)] underline-offset-4 transition-colors hover:decoration-ink"
                      >
                        {mobileStepsOpen ? "Hide" : "Show"}
                      </button>
                    </div>

                    <div id="mobile-registration-steps-list" hidden={!mobileStepsOpen}>
                      <ol className="divide-y divide-[var(--line)] px-[var(--s-4)]">
                        {REGISTRATION_STEPS.map((step) => (
                          <li
                            key={step.num}
                            className="flex items-start gap-[var(--s-2)] py-2.5 text-[length:var(--t-label)] leading-[1.45]"
                          >
                            <span
                              className={`mono mt-0.5 inline-flex flex-none items-center justify-center rounded-[var(--r-sm)] px-1.5 py-0.5 text-[12px] font-medium ${
                                step.active
                                  ? "bg-accent text-mint-ink"
                                  : "bg-surface text-muted"
                              }`}
                            >
                              {step.num}
                            </span>
                            <span className="min-w-0 text-support">
                              <strong className="font-semibold text-ink">
                                {step.title}.
                              </strong>{" "}
                              {step.detail}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </section>
                </div>
              </div>

              <div
                className="account-panel span-6 start-7 w-full self-start rounded-lg border border-[var(--line)] bg-bg p-[clamp(24px,3vw,40px)] max-sm:p-4"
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
                    className="pt-6 max-sm:pt-5"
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
                    className="pt-6 max-sm:pt-5"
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
      </main>

      <Footer isAuthPage />
    </>
  );
}
