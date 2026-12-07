import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AccountShell, type StepItem } from "../components/AccountShell";
import {
  FormField,
  FormStatus,
  type StatusState,
} from "../components/FormField";
import { Navbar } from "../components/Navbar";
import { postJson } from "../lib/api";
import { formatValidationSummary, validatePasswordPair } from "../lib/auth";
import {
  readSessionStorage,
  removeSessionStorage,
  writeSessionStorage,
} from "../lib/format";
import { usePageSetup } from "../lib/tasteKit";

const TOKEN_KEY = "uniopinion:pendingResetToken";
const RESET_STORAGE_KEYS = [
  TOKEN_KEY,
  "uniopinion:pendingResetEmail",
  "uniopinion:pendingResetMessage",
] as const;

const STEPS: StepItem[] = [
  {
    num: "01",
    title: "Password Reset requested",
    meta: "Account email submitted and verification mail sent.",
    state: "done",
  },
  {
    num: "02",
    title: "Reset link opened",
    meta: "The link is valid for 30 minutes from request.",
    state: "done",
  },
  {
    num: "03",
    title: "Set a new password",
    meta: "Save your new password, then sign in.",
    state: "current",
  },
];

type GateState =
  | { kind: "checking" }
  | { kind: "error"; title: string; message: string }
  | { kind: "ready"; token: string };

export function ResetPasswordPage() {
  usePageSetup("Choose a new password | UniOpinion");
  const navigate = useNavigate();

  const [gate, setGate] = useState<GateState>({ kind: "checking" });
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<{
    password?: string;
    confirmPassword?: string;
  }>({});
  const [status, setStatus] = useState<{ message: string; state: StatusState }>({
    message: "",
    state: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function verifyToken(): Promise<void> {
      const params = new URLSearchParams(window.location.search);
      const urlToken = params.get("token")?.trim() || "";
      if (urlToken) {
        window.history.replaceState(null, "", window.location.pathname);
        writeSessionStorage(TOKEN_KEY, urlToken);
      }

      const token = urlToken || readSessionStorage(TOKEN_KEY);
      if (!token) {
        if (!cancelled) {
          setGate({
            kind: "error",
            title: "Reset link required",
            message:
              "Open the password reset link from your email within 30 minutes of requesting it.",
          });
        }
        return;
      }

      try {
        await postJson(
          "/api/auth/verify-reset-token",
          { token },
          "Password reset link is invalid or expired.",
        );
        if (!cancelled) {
          setGate({ kind: "ready", token });
        }
      } catch (error) {
        removeSessionStorage(...RESET_STORAGE_KEYS);
        if (!cancelled) {
          setGate({
            kind: "error",
            title: "Reset link expired or invalid",
            message:
              error instanceof Error
                ? error.message
                : "Password reset link is invalid or expired.",
          });
        }
      }
    }

    void verifyToken();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (gate.kind === "ready") {
      passwordRef.current?.focus();
    }
  }, [gate.kind]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const fieldErrors = validatePasswordPair(
      password,
      confirmPassword,
      "Enter a new password.",
      "Confirm your new password.",
    );
    setErrors(fieldErrors);

    const errorKeys = Object.keys(fieldErrors);
    if (errorKeys.length > 0) {
      setStatus({
        message: formatValidationSummary(errorKeys.length),
        state: "error",
      });
      if (fieldErrors.password) {
        passwordRef.current?.focus();
      } else {
        confirmRef.current?.focus();
      }
      return;
    }

    if (gate.kind !== "ready") return;

    setSubmitting(true);
    setStatus({ message: "Updating your password.", state: "" });

    try {
      await postJson(
        "/api/auth/reset-password",
        { token: gate.token, password, confirmPassword },
        "Password could not be updated.",
      );
      removeSessionStorage(...RESET_STORAGE_KEYS);
      setStatus({
        message: "Password updated. Redirecting to sign in.",
        state: "success",
      });
      navigate("/?reset=success", { replace: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Password could not be updated.";
      if (/reset (link|token)/i.test(message)) {
        removeSessionStorage(...RESET_STORAGE_KEYS);
        setGate({
          kind: "error",
          title: "Reset link expired or invalid",
          message,
        });
        return;
      }
      setStatus({ message, state: "error" });
      setSubmitting(false);
    }
  }

  return (
    <AccountShell
      header={
        <Navbar
          variant="step"
          stepLabel="Step 3 of 3"
          stepAction={
            gate.kind === "ready" ? (
              <button
                className="btn btn--secondary"
                type="button"
                onClick={() => {
                  removeSessionStorage(...RESET_STORAGE_KEYS);
                  navigate("/", { replace: true });
                }}
              >
                Cancel
              </button>
            ) : null
          }
        />
      }
      headingId="reset-password-h"
      notice="Step 3 of 3 · Choose a new password."
      title="Choose a new password"
      lead="Set a strong password for your UniOpinion account. All active sessions will be signed out when your password changes."
      stepsLabel="Password reset progress"
      steps={STEPS}
    >
      {gate.kind !== "ready" ? (
        <div className="flex flex-col gap-4" role="status" aria-live="polite">
          <h2 className="text-[24px] leading-[1.2]">
            {gate.kind === "checking" ? "Checking your reset link" : gate.title}
          </h2>
          <FormStatus
            message={
              gate.kind === "checking"
                ? "Please wait while we check your link and load your password form."
                : gate.message
            }
            state={gate.kind === "error" ? "error" : ""}
          />
          {gate.kind === "error" ? (
            <div className="flex flex-wrap gap-3 max-sm:flex-col max-sm:items-stretch">
              <Link className="btn btn--primary max-sm:w-full" to="/forgot-password">
                Request a new link
              </Link>
              <Link className="btn btn--secondary max-sm:w-full" to="/">
                Return to sign in
              </Link>
            </div>
          ) : null}
        </div>
      ) : (
        <div>
          <div className="account-auth__head flex flex-col gap-1">
            <h2>Set your new password</h2>
          </div>
          <form
            className="account-form mt-6 flex flex-col gap-4"
            id="reset-password-form"
            noValidate
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
          >
            <FormField
              id="reset-new-password"
              name="password"
              label="New password"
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
                const nextErrors = validatePasswordPair(next, confirmPassword);
                setErrors((prev) => ({
                  password: prev.password ? nextErrors.password : undefined,
                  confirmPassword:
                    prev.confirmPassword && !nextErrors.confirmPassword
                      ? undefined
                      : prev.confirmPassword,
                }));
              }}
            />
            <FormField
              id="reset-confirm-password"
              name="confirmPassword"
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              required
              inputRef={confirmRef}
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
              type="submit"
              disabled={submitting}
            >
              Update password
            </button>
            <FormStatus message={status.message} state={status.state} />
          </form>
        </div>
      )}
    </AccountShell>
  );
}
