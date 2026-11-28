import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowIcon, FormField, FormStatus, type StatusState } from "../components/FormField";
import { loginUser, resendVerificationEmail, type SessionUser } from "../lib/api";
import { formatValidationSummary, isValidEmail, validateLoginFields } from "../lib/auth";

type LoginFormProps = {
  externalStatus?: { message: string; state: StatusState } | null;
  focusIdentifierSignal: number;
  onSuccess: (user: SessionUser) => void;
};

export function LoginForm({
  externalStatus,
  focusIdentifierSignal,
  onSuccess,
}: LoginFormProps) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({});
  const [status, setStatus] = useState<{ message: string; state: StatusState }>({
    message: "",
    state: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const [pendingResendEmail, setPendingResendEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<{
    message: string;
    state: StatusState;
  }>({ message: "", state: "" });

  const identifierRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (externalStatus) {
      setStatus(externalStatus);
    }
  }, [externalStatus]);

  useEffect(() => {
    if (focusIdentifierSignal > 0) {
      identifierRef.current?.focus({ preventScroll: true });
    }
  }, [focusIdentifierSignal]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setPendingResendEmail(null);
    setResendStatus({ message: "", state: "" });

    const fieldErrors = validateLoginFields({ identifier, password });
    setErrors(fieldErrors);

    const errorKeys = Object.keys(fieldErrors);
    if (errorKeys.length > 0) {
      setStatus({
        message: formatValidationSummary(errorKeys.length),
        state: "error",
      });
      if (fieldErrors.identifier) {
        identifierRef.current?.focus();
      } else {
        passwordRef.current?.focus();
      }
      return;
    }

    setSubmitting(true);
    setStatus({ message: "Signing in.", state: "" });
    const trimmedIdentifier = identifier.trim();

    try {
      const result = await loginUser(trimmedIdentifier, password);
      onSuccess(result.user);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "The request could not be completed.";
      setStatus({ message, state: "error" });
      if (/verification link|verify/i.test(message) && isValidEmail(trimmedIdentifier)) {
        setPendingResendEmail(trimmedIdentifier);
      }
      setSubmitting(false);
    }
  }

  async function handleResend(): Promise<void> {
    if (!pendingResendEmail) return;
    setResending(true);
    setResendStatus({ message: "Sending verification email.", state: "" });

    try {
      const result = await resendVerificationEmail(pendingResendEmail);
      setResendStatus({ message: result.message, state: "success" });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "The verification email could not be sent.";
      setResendStatus({ message, state: "error" });
    } finally {
      setResending(false);
    }
  }

  return (
    <>
      <form
        className="account-form flex flex-col gap-4"
        id="login-form"
        noValidate
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        <FormField
          id="login-identifier"
          name="identifier"
          label="Username or email"
          type="text"
          autoComplete="username"
          required
          inputRef={identifierRef}
          value={identifier}
          error={errors.identifier}
          onChange={(event) => {
            const next = event.target.value;
            setIdentifier(next);
            if (errors.identifier && next.trim()) {
              setErrors((prev) => ({ ...prev, identifier: undefined }));
            }
          }}
        />

        <FormField
          id="login-password"
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          inputRef={passwordRef}
          value={password}
          error={errors.password}
          onChange={(event) => {
            const next = event.target.value;
            setPassword(next);
            if (errors.password && next) {
              setErrors((prev) => ({ ...prev, password: undefined }));
            }
          }}
          extra={
            <div className="mt-0.5 flex justify-end">
              <Link
                className="m-link field__forgot-link inline-flex items-center text-[14px] font-medium leading-[1.4] text-muted hover:text-ink focus-visible:text-ink"
                to="/forgot-password"
              >
                Forgot password?
              </Link>
            </div>
          }
        />

        <button
          className="btn btn--primary account-submit"
          type="submit"
          disabled={submitting}
        >
          Log in
          <ArrowIcon />
        </button>

        <FormStatus id="login-status" message={status.message} state={status.state} />
      </form>

      <div
        className="mt-4 flex flex-col gap-3 border-t border-[var(--line)] pt-4"
        id="login-resend-box"
        hidden={!pendingResendEmail}
      >
        <button
          className="btn btn--secondary account-submit"
          id="login-resend-button"
          type="button"
          disabled={resending}
          onClick={() => {
            void handleResend();
          }}
        >
          Resend verification email
        </button>
        <FormStatus
          id="login-resend-status"
          message={resendStatus.message}
          state={resendStatus.state}
        />
      </div>
    </>
  );
}
