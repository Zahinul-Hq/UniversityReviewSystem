import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AccountShell, type StepItem } from "../components/AccountShell";
import {
  FormField,
  FormStatus,
  type StatusState,
} from "../components/FormField";
import { Navbar } from "../components/Navbar";
import { getCurrentUser, postJson } from "../lib/api";
import { formatValidationSummary, isValidEmail } from "../lib/auth";
import { writeSessionStorage } from "../lib/format";
import { usePageSetup } from "../lib/tasteKit";

const STEPS: StepItem[] = [
  {
    num: "01",
    title: "Enter your email",
    meta: "Use your primary or verified university email.",
    state: "current",
  },
  {
    num: "02",
    title: "Open your inbox/spam folder and click the reset link",
    meta: "if the mail is not found in your inbox, check your spam folder for the reset link.",
    state: "pending",
  },
  {
    num: "03",
    title: "Set a new password and confirm",
    meta: "Active sessions sign out after reset.",
    state: "pending",
  },
];

export function ForgotPasswordPage() {
  usePageSetup("Forgot password | UniOpinion");
  const navigate = useNavigate();

  const [emailAddress, setEmailAddress] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [status, setStatus] = useState<{ message: string; state: StatusState }>({
    message: "",
    state: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emailRef.current?.focus();
    let cancelled = false;
    void getCurrentUser()
      .then((user) => {
        if (!cancelled && user?.isProfileComplete) {
          navigate("/posts", { replace: true });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const trimmed = emailAddress.trim();

    if (!trimmed) {
      setEmailError("Enter your email address.");
      setStatus({ message: formatValidationSummary(1), state: "error" });
      emailRef.current?.focus();
      return;
    }
    if (!isValidEmail(trimmed)) {
      setEmailError("Enter an email address with an @ symbol.");
      setStatus({ message: formatValidationSummary(1), state: "error" });
      emailRef.current?.focus();
      return;
    }

    setEmailError(undefined);
    setSubmitting(true);
    setStatus({ message: "Sending password reset link. Check your inbox or spam folder.", state: "" });

    try {
      const result = await postJson<{ message?: string }>(
        "/api/auth/forgot-password",
        { emailAddress: trimmed },
        "Password reset link could not be sent.",
      );

      writeSessionStorage("uniopinion:pendingResetEmail", trimmed);
      writeSessionStorage(
        "uniopinion:pendingResetMessage",
        result.message ||
          "If an account exists for that email address, a password reset link has been sent. Check your inbox or spam folder.",
      );
      navigate("/check-reset-email");
    } catch (error) {
      setStatus({
        message:
          error instanceof Error
            ? error.message
            : "Password reset link could not be sent.",
        state: "error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AccountShell
      header={
        <Navbar
          variant="step"
          stepLabel="Step 1 of 3"
          stepAction={
            <Link className="btn btn--secondary" to="/">
              Back to sign in
            </Link>
          }
        />
      }
      headingId="forgot-password-h"
      notice="Step 1 of 3 · Reset link expires in 30 minutes"
      title="Reset your password"
      lead="Enter your primary account email or verified university email, open the reset link sent to that inbox, and choose a new password."
      stepsLabel="Password reset steps"
      steps={STEPS}
    >
      <div>
        <div className="account-auth__head flex flex-col gap-1">
          <h2>Request a reset link</h2>
          <p className="text-[14px] leading-[1.45] text-muted">
            We will email a one-time link to set a new password.
          </p>
        </div>

        <form
          className="account-form mt-6 flex flex-col gap-4"
          id="forgot-password-form"
          noValidate
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
        >
          <FormField
            id="forgot-email"
            name="emailAddress"
            label="Email address"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            inputRef={emailRef}
            value={emailAddress}
            error={emailError}
            onChange={(event) => {
              const next = event.target.value;
              setEmailAddress(next);
              if (emailError && isValidEmail(next)) {
                setEmailError(undefined);
              }
            }}
          />

          <button
            className="btn btn--primary account-submit"
            type="submit"
            disabled={submitting}
          >
            Send reset link
          </button>

          <FormStatus message={status.message} state={status.state} />
        </form>
      </div>
    </AccountShell>
  );
}
