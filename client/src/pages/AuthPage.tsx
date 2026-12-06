import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { MobileStepProgress, type StepItem } from "../components/AccountShell";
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
    detail: "University email recommended for instant studentship verification.",
    active: true,
  },
  {
    num: "02",
    title: "Open your mailbox to access verification link.",
    detail: "Verification link expires after 30 minutes.",
    active: false,
  },
  {
    num: "03",
    title: "Click verification link and set profile",
    detail: "Complete your profile and registration is complete.",
    active: false,
  },
] as const;

const SIGNUP_PROGRESS_STEPS: readonly StepItem[] = [
  {
    num: "01",
    title: "Register email",
    meta: "University email recommended for instant studentship verification.",
    state: "current",
  },
  {
    num: "02",
    title: "Open your inbox",
    meta: "Verification link expires after 30 minutes.",
    state: "pending",
  },
  {
    num: "03",
    title: "Set your profile",
    meta: "Complete your profile and registration is complete.",
    state: "pending",
  },
];

type PlatformFeatureIcon = "anonymous" | "community" | "ratings";

const PLATFORM_FEATURES: ReadonlyArray<{
  id: PlatformFeatureIcon;
  title: string;
  mobileLabel: string;
  detail: string;
}> = [
  {
    id: "anonymous",
    title: "Anonymous by default",
    mobileLabel: "Anonymous",
    detail:
      "Speak freely under a @username. Your email and identity always stay private.",
  },
  {
    id: "community",
    title: "Community-driven reviews",
    mobileLabel: "Community-Driven",
    detail:
      "Real campus stories from students, shaped by peer votes that surface what matters.",
  },
  {
    id: "ratings",
    title: "University ratings by students",
    mobileLabel: "Verified",
    detail:
      "Verified students rate their university across key campus areas so you see the real picture, not brochures.",
  },
];

function FeatureIcon({ icon }: { icon: PlatformFeatureIcon }) {
  if (icon === "anonymous") {
    return (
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
    );
  }

  if (icon === "community") {
    return (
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
        <path d="M10.8 13.5v-1a2.4 2.4 0 0 0-2.4-2.4H4.6a2.4 2.4 0 0 0-2.4 2.4v1" />
        <circle cx="6.5" cy="5.5" r="2.2" />
        <path d="M13.8 13.5v-1a2.2 2.2 0 0 0-1.6-2.1" />
        <path d="M10.4 3.4a2.2 2.2 0 0 1 0 4.2" />
      </svg>
    );
  }

  return (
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
      <path d="m8 2.2 1.75 3.55 3.92.57-2.84 2.76.67 3.9L8 11.14 4.5 12.98l.67-3.9-2.84-2.76 3.92-.57L8 2.2Z" />
    </svg>
  );
}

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

  usePageSetup("UniOpinion: Your University, Your Opinion");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("reset") === "success") {
      params.delete("reset");
      const query = params.toString();
      const nextUrl = `${window.location.pathname}${query ? `?${query}`: ""}${window.location.hash}`;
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
              <div className="hero-copy span-5 flex h-auto flex-col max-lg:w-full">
                <p className="hero-notice max-sm:hidden">
                  An unspoken opinion changes nothing. A shared one can guide someone's biggest decision
                </p>
                <h1
                  className="account-hero__brand-title mt-4 max-sm:mt-0"
                  id="account-h"
                >
                  <span className="block">UniOpinion</span>
                  <span className="account-hero__brand-tagline block">
                    Your University, Your Opinion.
                  </span>
                </h1>

                <ul
                  className="mt-4 flex w-full items-start gap-2 text-center sm:hidden"
                  aria-label="Key UniOpinion features"
                >
                  {PLATFORM_FEATURES.map((feature) => (
                    <li
                      key={feature.id}
                      className="flex min-w-0 flex-1 flex-col items-center gap-1"
                    >
                      <span
                        className="inline-flex h-6 w-6 items-center justify-center text-ink"
                        aria-hidden="true"
                      >
                        <FeatureIcon icon={feature.id} />
                      </span>
                      <span className="text-[12px] font-medium leading-[1.25] text-muted">
                        {feature.mobileLabel}
                      </span>
                    </li>
                  ))}
                </ul>

                <div
                  className="account-aside flex flex-col"
                  id="login-aside"
                  hidden={isSignup}
                >
                  <ul
                    className="onboarding-steps onboarding-steps--hide-mobile onboarding-steps--login mt-8 flex flex-col max-lg:mt-6"
                    aria-label="Key UniOpinion features"
                  >
                    {PLATFORM_FEATURES.map((feature, index) => (
                      <li
                        key={feature.id}
                        className={`flex items-start gap-3 border-t border-[var(--line)] py-3 ${
                          index === PLATFORM_FEATURES.length - 1 ? "border-b" : ""
                        }`}
                      >
                        <span
                          className="flex w-[44px] shrink-0"
                          aria-hidden="true"
                        >
                          <span className="inline-flex h-[30px] min-w-[36px] items-center justify-center rounded-sm border border-[var(--line)] bg-surface px-1.5 text-[13px] font-medium text-ink">
                            <FeatureIcon icon={feature.id} />
                          </span>
                        </span>
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="text-[16px] font-medium leading-[1.35] text-ink">
                            {feature.title}
                          </span>
                          <span className="text-[14px] leading-[1.45] text-muted">
                            {feature.detail}
                          </span>
                        </div>
                      </li>
                    ))}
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
                        ? "Use your university email or a personal email to register."
                        : "Use your username, personal email, or verified university email to login."}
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
                    <MobileStepProgress
                      steps={SIGNUP_PROGRESS_STEPS}
                      label="Registration steps"
                      hint="30 min link"
                      className="mb-4"
                    />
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
