import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowIcon, FormField, FormStatus, type StatusState } from "../components/FormField";
import {
  getUniversityCatalog,
  registerUser,
  type UniversityDomainEntry,
} from "../lib/api";
import {
  formatValidationSummary,
  getSignupEmailHint,
  validateSignupFields,
} from "../lib/auth";

const PENDING_SIGNUP_EMAIL_KEY = "uniopinion:pendingSignupEmail";
const PENDING_SIGNUP_MESSAGE_KEY = "uniopinion:pendingSignupMessage";
const PENDING_SIGNUP_UNIVERSITY_KEY = "uniopinion:pendingSignupUniversity";

type SignupFormProps = {
  active: boolean;
  focusEmailSignal: number;
};

export function SignupForm({ active, focusEmailSignal }: SignupFormProps) {
  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<{
    emailAddress?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [status, setStatus] = useState<{ message: string; state: StatusState }>({
    message: "",
    state: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const [catalog, setCatalog] = useState<UniversityDomainEntry[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const catalogStartedRef = useRef(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!active || catalogStartedRef.current) return;
    catalogStartedRef.current = true;
    let cancelled = false;

    void getUniversityCatalog()
      .then((universities) => {
        if (cancelled) return;
        setCatalog(universities);
        setCatalogLoaded(true);
      })
      .catch(() => {
        catalogStartedRef.current = false;
      });

    return () => {
      cancelled = true;
    };
  }, [active]);

  useEffect(() => {
    if (focusEmailSignal > 0) {
      emailRef.current?.focus({ preventScroll: true });
    }
  }, [focusEmailSignal]);

  const emailHint = getSignupEmailHint(emailAddress, catalog, catalogLoaded);
  const displayedEmailError =
    emailHint?.state === "alias-error" ? emailHint.text : errors.emailAddress;
  const visibleHint =
    emailHint && emailHint.state !== "alias-error" ? emailHint : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    const fieldErrors = validateSignupFields(
      { emailAddress, password, confirmPassword },
      catalog,
    );
    setErrors(fieldErrors);

    const errorKeys = Object.keys(fieldErrors);
    if (errorKeys.length > 0) {
      setStatus({
        message: formatValidationSummary(errorKeys.length),
        state: "error",
      });
      if (fieldErrors.emailAddress) {
        emailRef.current?.focus();
      } else if (fieldErrors.password) {
        passwordRef.current?.focus();
      } else {
        confirmPasswordRef.current?.focus();
      }
      return;
    }

    setSubmitting(true);
    setStatus({ message: "Creating your account.", state: "" });
    const trimmedEmail = emailAddress.trim();

    try {
      const result = await registerUser(trimmedEmail, password, confirmPassword);
      try {
        window.sessionStorage.setItem(PENDING_SIGNUP_EMAIL_KEY, trimmedEmail);
        window.sessionStorage.setItem(
          PENDING_SIGNUP_MESSAGE_KEY,
          result.message ||
            "Check your email for a verification link and follow the instructions to verify your account.",
        );
        if (result.matchedUniversity?.universityName) {
          window.sessionStorage.setItem(
            PENDING_SIGNUP_UNIVERSITY_KEY,
            result.matchedUniversity.universityName,
          );
        } else {
          window.sessionStorage.removeItem(PENDING_SIGNUP_UNIVERSITY_KEY);
        }
      } catch {
        // Proceed to check-email page even if sessionStorage is restricted.
      }
      window.location.assign("/check-email");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "The request could not be completed.";
      setStatus({ message, state: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      className="account-form flex flex-col gap-4"
      id="signup-form"
      noValidate
      onSubmit={(event) => {
        void handleSubmit(event);
      }}
    >
      <FormField
        id="signup-email"
        name="emailAddress"
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@university.edu.bd or personal email"
        required
        inputRef={emailRef}
        value={emailAddress}
        error={displayedEmailError}
        help="Use your university email to verify your student status in 1 step, or use a personal email and verify later."
        extraDescribedBy="signup-email-hint"
        onChange={(event) => {
          const next = event.target.value;
          setEmailAddress(next);
          if (errors.emailAddress) {
            const nextErrors = validateSignupFields(
              { emailAddress: next, password, confirmPassword },
              catalog,
            );
            if (!nextErrors.emailAddress) {
              setErrors((prev) => ({ ...prev, emailAddress: undefined }));
            }
          }
        }}
        extra={
          <p
            className="signup-domain-hint rounded-sm border border-[var(--line)] bg-surface px-3 py-2.5 text-[14px] leading-[1.45] text-muted"
            id="signup-email-hint"
            role="status"
            aria-live="polite"
            data-state={visibleHint?.state}
            hidden={!visibleHint}
          >
            {visibleHint?.text ?? ""}
          </p>
        }
      />

      <FormField
        id="signup-password"
        name="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
        inputRef={passwordRef}
        value={password}
        error={errors.password}
        help="At least 8 characters with an uppercase letter, a number, and a special character."
        onChange={(event) => {
          const next = event.target.value;
          setPassword(next);
          const nextErrors = validateSignupFields(
            { emailAddress, password: next, confirmPassword },
            catalog,
          );
          setErrors((prev) => ({
            ...prev,
            password: prev.password ? nextErrors.password : undefined,
            confirmPassword:
              prev.confirmPassword && !nextErrors.confirmPassword
                ? undefined
                : prev.confirmPassword,
          }));
        }}
      />

      <FormField
        id="signup-confirm-password"
        name="confirmPassword"
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        required
        inputRef={confirmPasswordRef}
        value={confirmPassword}
        error={errors.confirmPassword}
        onChange={(event) => {
          const next = event.target.value;
          setConfirmPassword(next);
          if (errors.confirmPassword && next === password) {
            setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
          }
        }}
      />

      <button
        className="btn btn--primary account-submit"
        id="signup-submit"
        type="submit"
        disabled={submitting}
      >
        Create account
        <ArrowIcon />
      </button>

      <FormStatus id="signup-status" message={status.message} state={status.state} />
    </form>
  );
}
