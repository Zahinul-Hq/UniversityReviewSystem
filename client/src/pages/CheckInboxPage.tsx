import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AccountShell, type StepItem } from "../components/AccountShell";
import { FormStatus, type StatusState } from "../components/FormField";
import { Navbar } from "../components/Navbar";
import { getCurrentUser, postJson, resendVerificationEmail } from "../lib/api";
import { readSessionStorage, removeSessionStorage } from "../lib/format";
import { usePageSetup } from "../lib/tasteKit";

const SIGNUP_KEYS = [
  "uniopinion:pendingSignupEmail",
  "uniopinion:pendingSignupMessage",
  "uniopinion:pendingSignupUniversity",
] as const;

const RESET_KEYS = [
  "uniopinion:pendingResetEmail",
  "uniopinion:pendingResetMessage",
] as const;

type CheckInboxPageProps = {
  mode: "signup" | "reset";
};

export function CheckInboxPage({ mode }: CheckInboxPageProps) {
  const isSignup = mode === "signup";
  usePageSetup("Check your email | UniOpinion");

  const [pendingEmail] = useState(() =>
    readSessionStorage(isSignup ? SIGNUP_KEYS[0] : RESET_KEYS[0]),
  );
  const [pendingMessage] = useState(() =>
    readSessionStorage(isSignup ? SIGNUP_KEYS[1] : RESET_KEYS[1]),
  );
  const [pendingUniversity] = useState(() =>
    isSignup ? readSessionStorage(SIGNUP_KEYS[2]) : "",
  );
  const [resending, setResending] = useState(false);
  const [status, setStatus] = useState<{ message: string; state: StatusState }>({
    message: "",
    state: "",
  });

  function clearPending(): void {
    removeSessionStorage(...(isSignup ? SIGNUP_KEYS : RESET_KEYS));
  }

  useEffect(() => {
    let cancelled = false;
    void getCurrentUser()
      .then((user) => {
        if (!cancelled && user?.isProfileComplete) {
          removeSessionStorage(...(isSignup ? SIGNUP_KEYS : RESET_KEYS));
          window.location.replace("/posts");
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isSignup]);

  async function handleResend(): Promise<void> {
    if (!pendingEmail) return;
    setResending(true);
    setStatus({
      message: isSignup
        ? "Sending verification email."
        : "Sending password reset email.",
      state: "",
    });

    try {
      const result = isSignup
        ? await resendVerificationEmail(pendingEmail)
        : await postJson<{ message?: string }>(
            "/api/auth/forgot-password",
            { emailAddress: pendingEmail },
            "Password reset email could not be sent.",
          );
      setStatus({
        message: result.message || "Email sent.",
        state: "success",
      });
    } catch (error) {
      setStatus({
        message:
          error instanceof Error ? error.message : "The email could not be sent.",
        state: "error",
      });
    } finally {
      setResending(false);
    }
  }

  const steps: StepItem[] = isSignup
    ? [
        {
          num: "01",
          title: "Email verification mail sent",
          meta: "Email submitted and verification mail sent.",
          state: "done",
        },
        {
          num: "02",
          title: "Verification link sent. Check your inbox/spam folder",
          meta: "The link is valid for 30 minutes from request.",
          state: "current",
        },
        {
          num: "03",
          title: "Set your profile",
          meta: "Pick username, university, and department.",
          state: "pending",
        },
      ]
    : [
        {
          num: "01",
          title: "Password Reset requested",
          meta: "Account email submitted and verification mail sent.",
          state: "done",
        },
        {
          num: "02",
          title: "Verification link sent. Check your inbox/spam folder",
          meta: "The link is valid for 30 minutes from request.",
          state: "current",
        },
        {
          num: "03",
          title: "Set a new password",
          meta: "Update your password and sign back in.",
          state: "pending",
        },
      ];

  const defaultMessage = isSignup
    ? "Check your email for a verification link and follow the instructions to verify your account."
    : "If an account exists for that email address, a password reset link has been sent.";

  return (
    <AccountShell
      header={
        <Navbar
          variant="step"
          stepLabel="Step 2 of 3"
          stepAction={
            <Link
              className="btn btn--secondary"
              to="/"
              onClick={clearPending}
            >
              Back to sign in
            </Link>
          }
        />
      }
      headingId={isSignup ? "check-email-h" : "check-reset-email-h"}
      notice="Step 2 of 3 · Verification mail sent."
      title="Check your email or spam folder"
      lead={
        isSignup
          ? "Open the verification link we sent to your inbox, then set your username, university, and department to verify your account. If you don't see the mail, check your spam folder."
          : "Open the password reset link we sent to your inbox, then choose a new password to regain access to your account. If you don't see the mail, check your spam folder."
      }
      stepsLabel={isSignup ? "Account setup progress" : "Password reset progress"}
      steps={steps}
      mobileStepHint="30 min link"
    >
      <div className="flex flex-col gap-4">
        <div className="account-auth__head flex flex-col gap-1">
          <h2>{isSignup ? "Verification link sent" : "Reset link sent"}</h2>
          {pendingEmail ? (
            <p className="text-[14px] leading-[1.45] text-muted">
              {isSignup ? `Sent to ${pendingEmail}` : `Requested for ${pendingEmail}`}
            </p>
          ) : null}
        </div>

        <p role="status" aria-live="polite">
          {pendingMessage || defaultMessage}
        </p>

        {isSignup && pendingUniversity ? (
          <p
            className="signup-domain-hint rounded-sm border border-[var(--line)] px-3 py-2.5 text-[14px] leading-[1.45]"
            data-state="match"
          >
            Institutional signup detected — opening this link will verify your
            account and {pendingUniversity} student affiliation in one step.
          </p>
        ) : null}

        <p className="t-small muted">
          {isSignup
            ? "Open the link within 30 minutes and submit your profile to verify your address. Requesting a new link invalidates any earlier verification link."
            : "Open the link within 30 minutes and submit a new password. Requesting a new link invalidates any earlier reset link."}
        </p>

        <div className="flex flex-wrap gap-3 max-sm:flex-col max-sm:items-stretch">
          {pendingEmail ? (
            <button
              className="btn btn--primary max-sm:w-full"
              type="button"
              disabled={resending}
              onClick={() => {
                void handleResend();
              }}
            >
              {isSignup ? "Resend verification email" : "Resend reset email"}
            </button>
          ) : null}
          <Link
            className="btn btn--secondary max-sm:w-full"
            to="/"
            onClick={clearPending}
          >
            Return to log in
          </Link>
        </div>

        <FormStatus message={status.message} state={status.state} />
      </div>
    </AccountShell>
  );
}
