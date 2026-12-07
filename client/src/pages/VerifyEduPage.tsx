import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AccountShell, type StepItem } from "../components/AccountShell";
import {
  ArrowIcon,
  FormField,
  FormStatus,
  type StatusState,
} from "../components/FormField";
import { Navbar } from "../components/Navbar";
import {
  getCurrentUser,
  getJson,
  postJson,
  redirectIfProfileIncomplete,
  type SessionUser,
} from "../lib/api";
import {
  emailMatchesDomains,
  formatAcceptedDomains,
  formatValidationSummary,
  hasPlusAlias,
  isValidEmail,
  PLUS_ALIAS_ERROR,
} from "../lib/auth";
import {
  readSessionStorage,
  removeSessionStorage,
  writeSessionStorage,
} from "../lib/format";
import { usePageSetup } from "../lib/tasteKit";

const TOKEN_KEY = "uniopinion:pendingEduVerificationToken";

type EduStatusResponse = {
  isVerified: boolean;
  eduMailAddress: string | null;
  departmentName: string | null;
  university: {
    name: string;
    shortName: string;
    eduMailDomains: string[];
  } | null;
  pendingVerification: { eduMailAddress: string } | null;
};

type EduInspectResponse = {
  username: string | null;
  universityName: string | null;
  eduMailAddress: string | null;
};

type EduConfirmResponse = {
  message?: string;
  isCurrentSessionUser?: boolean;
  user?: {
    username?: string | null;
    universityName?: string | null;
    eduMailAddress?: string | null;
  };
};

type ViewState =
  | {
      kind: "gate";
      title: string;
      message: string;
      isError?: boolean;
      showActions?: boolean;
      primaryTo?: string;
      primaryLabel?: string;
    }
  | { kind: "already-verified"; status: EduStatusResponse }
  | { kind: "unavailable"; status: EduStatusResponse }
  | { kind: "request"; status: EduStatusResponse; pendingEmail: string }
  | { kind: "confirm"; token: string; inspection: EduInspectResponse }
  | { kind: "confirmed"; result: EduConfirmResponse };

function ContextBox({
  rows,
}: {
  rows: Array<{ label: string; value: string | string[]; mono?: boolean }>;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-[var(--line)] bg-surface p-4">
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex flex-wrap items-center justify-between gap-2 text-[14px]"
        >
          <span className="text-muted">{row.label}</span>
          {Array.isArray(row.value) ? (
            <div className="flex flex-wrap gap-1.5">
              {row.value.map((domain) => (
                <span
                  key={domain}
                  className="mono inline-flex items-center rounded-sm border border-[var(--line)] bg-bg px-2 py-0.5 text-[12px] text-ink"
                >
                  @{domain}
                </span>
              ))}
            </div>
          ) : (
            <span className={`font-medium text-ink ${row.mono ? "mono" : ""}`}>
              {row.value}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export function VerifyEduPage() {
  usePageSetup("Verify university email | UniOpinion");

  const [user, setUser] = useState<SessionUser | null>(null);
  const [view, setView] = useState<ViewState>({
    kind: "gate",
    title: "Checking verification status",
    message: "Please wait while we load your account details.",
    showActions: false,
  });

  const [eduEmail, setEduEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [requestStatus, setRequestStatus] = useState<{
    message: string;
    state: StatusState;
  }>({ message: "", state: "" });
  const [confirmStatus, setConfirmStatus] = useState<{
    message: string;
    state: StatusState;
  }>({ message: "", state: "" });
  const [busy, setBusy] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadConfirmFlow(token: string): Promise<void> {
      setView({
        kind: "gate",
        title: "Checking your verification link",
        message:
          "Please wait while we inspect your institutional verification link.",
        showActions: false,
      });

      void getCurrentUser()
        .then((u) => {
          if (!cancelled) setUser(u);
        })
        .catch(() => {});

      try {
        const inspection = await postJson<EduInspectResponse>(
          "/api/auth/edu-verification/inspect",
          { token },
          "Institutional verification link is invalid or expired.",
        );
        if (!cancelled) {
          setView({ kind: "confirm", token, inspection });
        }
      } catch (error) {
        removeSessionStorage(TOKEN_KEY);
        if (!cancelled) {
          setView({
            kind: "gate",
            title: "Verification link expired or invalid",
            message:
              error instanceof Error
                ? error.message
                : "This institutional verification link is no longer active. Request a fresh link to verify your account.",
            isError: true,
            showActions: true,
            primaryTo: "/verify-edu",
            primaryLabel: "Request a new link",
          });
        }
      }
    }

    async function loadRequestFlow(): Promise<void> {
      const currentUser = await getCurrentUser().catch(() => null);
      if (cancelled) return;
      if (currentUser && redirectIfProfileIncomplete(currentUser)) return;
      setUser(currentUser);

      if (!currentUser) {
        setView({
          kind: "gate",
          title: "Sign in to verify your university email",
          message:
            "Log in to your UniOpinion account first so we can send a verification link for your campus email.",
          showActions: true,
          primaryTo: "/",
          primaryLabel: "Sign in",
        });
        return;
      }

      try {
        const status = await getJson<EduStatusResponse>(
          "/api/auth/edu-verification/status",
          "Verification status could not be loaded.",
        );
        if (cancelled) return;
        if (status.isVerified) {
          setView({ kind: "already-verified", status });
          return;
        }
        const domains = status.university?.eduMailDomains || [];
        if (!status.university || domains.length === 0) {
          setView({ kind: "unavailable", status });
          return;
        }
        const pendingEmail = status.pendingVerification?.eduMailAddress || "";
        if (pendingEmail) setEduEmail(pendingEmail);
        setView({ kind: "request", status, pendingEmail });
      } catch (error) {
        if (!cancelled) {
          setView({
            kind: "gate",
            title: "Could not load verification status",
            message:
              error instanceof Error
                ? error.message
                : "Try reloading this page.",
            isError: true,
            showActions: true,
            primaryTo: "/verify-edu",
            primaryLabel: "Try again",
          });
        }
      }
    }

    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get("token")?.trim() || "";
    if (urlToken) {
      window.history.replaceState(null, "", window.location.pathname);
      writeSessionStorage(TOKEN_KEY, urlToken);
      void loadConfirmFlow(urlToken);
    } else {
      const stored = readSessionStorage(TOKEN_KEY);
      if (stored) {
        void loadConfirmFlow(stored);
      } else {
        void loadRequestFlow();
      }
    }

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (view.kind === "request") emailRef.current?.focus();
    if (view.kind === "confirm") confirmBtnRef.current?.focus();
  }, [view.kind]);

  function getEduEmailValidationError(rawValue: string): string | undefined {
    const trimmed = rawValue.trim().toLowerCase();
    if (!trimmed) return "Enter your university email address.";
    if (!isValidEmail(trimmed)) return "Enter an email address with an @ symbol.";
    if (hasPlusAlias(trimmed)) return PLUS_ALIAS_ERROR;
    if (view.kind === "request" && view.status.university) {
      const domains = view.status.university.eduMailDomains || [];
      if (!emailMatchesDomains(trimmed, domains)) {
        return `Use a ${view.status.university.name} email ending in ${formatAcceptedDomains(domains)} (subdomains are accepted).`;
      }
    }
    return undefined;
  }

  async function handleRequestSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    if (view.kind !== "request") return;

    const err = getEduEmailValidationError(eduEmail);
    setEmailError(err);
    if (err) {
      setRequestStatus({ message: formatValidationSummary(1), state: "error" });
      emailRef.current?.focus();
      return;
    }

    setBusy(true);
    setRequestStatus({ message: "Sending verification link.", state: "" });

    try {
      const result = await postJson<{ eduMailAddress?: string; message?: string }>(
        "/api/auth/edu-verification/request",
        { eduMailAddress: eduEmail.trim() },
        "The verification email could not be sent.",
      );
      setView({
        ...view,
        pendingEmail: result.eduMailAddress || eduEmail.trim(),
      });
      setRequestStatus({
        message: result.message || "Verification link sent.",
        state: "success",
      });
    } catch (error) {
      setRequestStatus({
        message:
          error instanceof Error
            ? error.message
            : "The verification email could not be sent.",
        state: "error",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmClick(): Promise<void> {
    if (view.kind !== "confirm") return;
    setBusy(true);
    setConfirmStatus({
      message: "Verifying your institutional email.",
      state: "",
    });

    try {
      const result = await postJson<EduConfirmResponse>(
        "/api/auth/edu-verification/confirm",
        { token: view.token },
        "Your institutional email could not be verified.",
      );
      removeSessionStorage(TOKEN_KEY);
      if (result.isCurrentSessionUser) {
        const refreshed = await getCurrentUser().catch(() => null);
        if (refreshed) setUser(refreshed);
      }
      setView({ kind: "confirmed", result });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Your institutional email could not be verified.";
      if (
        /expired|invalid|already verified|already linked|no longer matches/i.test(
          message,
        )
      ) {
        removeSessionStorage(TOKEN_KEY);
      }
      setConfirmStatus({ message, state: "error" });
    } finally {
      setBusy(false);
    }
  }

  const notice =
    view.kind === "already-verified"
      ? "Student verification · Verified"
      : view.kind === "confirm"
        ? "Step 3 of 3 · Confirm your institutional email"
        : view.kind === "confirmed"
          ? "Student verification · Complete"
          : "Student verification · Link expires in 30 minutes";

  const stepStates: [StepItem["state"], StepItem["state"], StepItem["state"]] =
    view.kind === "already-verified" || view.kind === "confirmed"
      ? ["done", "done", "done"]
      : view.kind === "confirm"
        ? ["done", "done", "current"]
        : view.kind === "request" && view.pendingEmail
          ? ["done", "current", "pending"]
          : ["current", "pending", "pending"];

  const steps: StepItem[] = [
    {
      num: "01",
      title: "Enter university email",
      meta: "Must match the university on your profile.",
      state: stepStates[0],
    },
    {
      num: "02",
      title: "Open your edu inbox",
      meta: "One-time link valid for 30 minutes.",
      state: stepStates[1],
    },
    {
      num: "03",
      title: "Confirm and unlock",
      meta: "Submit campus ratings and cast 2× votes.",
      state: stepStates[2],
    },
  ];

  return (
    <AccountShell
      header={<Navbar showSessionActions user={user} />}
      headingId="verify-edu-h"
      notice={notice}
      title="Verify your university email"
      lead="Confirm your institutional inbox once to unlock official 1 to 5 campus ratings, 2× endorsement weight, and a verified student badge on student reviews."
      stepsLabel="Institutional verification steps"
      steps={steps}
    >
      {view.kind === "gate" ? (
        <div className="flex flex-col gap-4" role="status" aria-live="polite">
          <h2 className="text-[24px] leading-[1.2]">{view.title}</h2>
          <FormStatus
            message={view.message}
            state={view.isError ? "error" : ""}
          />
          {view.showActions ? (
            <div className="flex flex-wrap gap-3 max-sm:flex-col max-sm:items-stretch">
              <Link
                className="btn btn--primary max-sm:w-full"
                to={view.primaryTo || "/"}
              >
                {view.primaryLabel || "Sign in"}
              </Link>
              <Link className="btn btn--secondary max-sm:w-full" to="/posts">
                Browse reviews
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}

      {view.kind === "already-verified" ? (
        <div className="flex flex-col gap-4">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,#1c6b43_30%,var(--line))] bg-[color-mix(in_oklab,var(--p-accent)_45%,var(--p-bg))] px-2.5 py-1 text-[13px] font-semibold text-mint-ink">
            Verified student
          </span>
          <div className="account-auth__head flex flex-col gap-1">
            <h2>Your student affiliation is verified</h2>
            <p className="text-[14px] leading-[1.45] text-muted">
              Your verified campus status is permanent and active across UniOpinion.
            </p>
          </div>
          <ContextBox
            rows={[
              { label: "University", value: view.status.university?.name || "—" },
              { label: "Department", value: view.status.departmentName || "—" },
              {
                label: "Verification source",
                value: view.status.eduMailAddress || "Verified by administrator",
                mono: true,
              },
            ]}
          />
          <div className="flex flex-wrap gap-3 max-sm:flex-col max-sm:items-stretch">
            <Link
              className="btn btn--primary max-sm:w-full"
              to="/rate-university"
            >
              Rate your university
              <ArrowIcon />
            </Link>
            <Link className="btn btn--secondary max-sm:w-full" to="/posts">
              Browse reviews
            </Link>
          </div>
        </div>
      ) : null}

      {view.kind === "unavailable" ? (
        <div className="flex flex-col gap-4">
          <div className="account-auth__head flex flex-col gap-1">
            <h2>Automatic verification unavailable</h2>
            <p className="text-[14px] leading-[1.45] text-muted">
              {view.status.university
                ? `Automatic email verification is not configured for ${view.status.university.name} yet.`
                : "Automatic email verification is not available for your current profile."}
            </p>
          </div>
          <ContextBox
            rows={[
              { label: "University", value: view.status.university?.name || "—" },
              { label: "Department", value: view.status.departmentName || "—" },
            ]}
          />
          <p className="t-small muted">
            You can still browse, publish student reviews, and vote on posts.
            Please contact an administrator if your campus uses an official
            student email domain.
          </p>
          <div className="flex flex-wrap gap-3 max-sm:flex-col max-sm:items-stretch">
            <Link className="btn btn--primary max-sm:w-full" to="/posts">
              Browse reviews
            </Link>
            <Link
              className="btn btn--secondary max-sm:w-full"
              to="/university-reviews"
            >
              University ratings
            </Link>
          </div>
        </div>
      ) : null}

      {view.kind === "request" ? (
        <div className="flex flex-col gap-4">
          <div className="account-auth__head flex flex-col gap-1">
            <h2>Send a verification link</h2>
            <p className="text-[14px] leading-[1.45] text-muted">
              Once verified, you can also sign in or reset your password with
              either email.
            </p>
          </div>
          <ContextBox
            rows={[
              {
                label: "University",
                value: view.status.university
                  ? `${view.status.university.name} (${view.status.university.shortName})`
                  : "—",
              },
              { label: "Department", value: view.status.departmentName || "—" },
              {
                label: "Accepted domains",
                value: view.status.university?.eduMailDomains || [],
              },
            ]}
          />
          {view.pendingEmail ? (
            <p
              className="signup-domain-hint rounded-sm border border-[var(--line)] px-3 py-2.5 text-[14px] leading-[1.45]"
              data-state="match"
            >
              A verification link was sent to {view.pendingEmail}. Open your
              inbox within 30 minutes, or send a new link below.
            </p>
          ) : null}

          <form
            className="account-form flex flex-col gap-4"
            noValidate
            onSubmit={(event) => {
              void handleRequestSubmit(event);
            }}
          >
            <FormField
              id="edu-email-input"
              name="eduMailAddress"
              label="Institutional email address"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder={
                view.status.university?.eduMailDomains[0]
                  ? `you@${view.status.university.eduMailDomains[0]}`
                  : undefined
              }
              required
              inputRef={emailRef}
              value={eduEmail}
              error={emailError}
              help="Subdomains of the accepted campus domains are supported. Addresses with '+' aliases are not accepted."
              onChange={(event) => {
                const next = event.target.value;
                setEduEmail(next);
                const liveErr = next.trim()
                  ? getEduEmailValidationError(next)
                  : undefined;
                if (!liveErr || hasPlusAlias(next) || isValidEmail(next)) {
                  setEmailError(liveErr);
                }
              }}
            />
            <button
              className="btn btn--primary account-submit"
              type="submit"
              disabled={busy}
            >
              Send verification link
              <ArrowIcon />
            </button>
            <FormStatus
              message={requestStatus.message}
              state={requestStatus.state}
            />
          </form>
        </div>
      ) : null}

      {view.kind === "confirm" ? (
        <div className="flex flex-col gap-4">
          <div className="account-auth__head flex flex-col gap-1">
            <h2>Confirm institutional email</h2>
            <p className="text-[14px] leading-[1.45] text-muted">
              Verify that these account details match yours before confirming.
            </p>
          </div>
          <ContextBox
            rows={[
              {
                label: "UniOpinion account",
                value: view.inspection.username
                  ? `@${view.inspection.username}`
                  : "Your UniOpinion account",
                mono: true,
              },
              {
                label: "University",
                value: view.inspection.universityName || "—",
              },
              {
                label: "Institutional email",
                value: view.inspection.eduMailAddress || "—",
                mono: true,
              },
            ]}
          />
          <p className="t-small muted">
            Once linked, this institutional email permanently verifies your
            student affiliation on this account.
          </p>
          <div className="flex flex-wrap gap-3 max-sm:flex-col max-sm:items-stretch">
            <button
              ref={confirmBtnRef}
              className="btn btn--primary max-sm:w-full"
              type="button"
              disabled={busy}
              onClick={() => {
                void handleConfirmClick();
              }}
            >
              Confirm and verify affiliation
              <ArrowIcon />
            </button>
            <Link
              className="btn btn--secondary max-sm:w-full"
              to="/posts"
              onClick={() => removeSessionStorage(TOKEN_KEY)}
            >
              Cancel
            </Link>
          </div>
          <FormStatus
            message={confirmStatus.message}
            state={confirmStatus.state}
          />
        </div>
      ) : null}

      {view.kind === "confirmed" ? (
        <div className="flex flex-col gap-4">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[color-mix(in_oklab,#1c6b43_30%,var(--line))] bg-[color-mix(in_oklab,var(--p-accent)_45%,var(--p-bg))] px-2.5 py-1 text-[13px] font-semibold text-mint-ink">
            Verified student
          </span>
          <div className="account-auth__head flex flex-col gap-1">
            <h2>University affiliation verified</h2>
            <p className="text-[14px] leading-[1.45] text-muted">
              {view.result.isCurrentSessionUser
                ? view.result.message ||
                  "Your institutional email is verified. You can now submit official campus ratings and cast 2× votes."
                : "Your institutional email is verified. Sign in here or return to your signed-in browser and refresh."}
            </p>
          </div>
          <ContextBox
            rows={[
              {
                label: "UniOpinion account",
                value: view.result.user?.username
                  ? `@${view.result.user.username}`
                  : "Your UniOpinion account",
                mono: true,
              },
              {
                label: "University",
                value: view.result.user?.universityName || "—",
              },
              {
                label: "Institutional email",
                value: view.result.user?.eduMailAddress || "—",
                mono: true,
              },
            ]}
          />
          <div className="flex flex-wrap gap-3 max-sm:flex-col max-sm:items-stretch">
            <Link
              className="btn btn--primary max-sm:w-full"
              to={
                view.result.isCurrentSessionUser ? "/rate-university" : "/"
              }
            >
              {view.result.isCurrentSessionUser
                ? "Rate your university"
                : "Sign in to UniOpinion"}
              <ArrowIcon />
            </Link>
            <Link className="btn btn--secondary max-sm:w-full" to="/posts">
              Browse reviews
            </Link>
          </div>
        </div>
      ) : null}
    </AccountShell>
  );
}
