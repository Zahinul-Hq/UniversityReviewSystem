import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AccountShell, type StepItem } from "../components/AccountShell";
import {
  FormField,
  FormStatus,
  SelectField,
  type StatusState,
} from "../components/FormField";
import { Navbar } from "../components/Navbar";
import {
  getCurrentUser,
  getUniversityDepartments,
  postJson,
  type UniversityDepartmentItem,
} from "../lib/api";
import { formatValidationSummary, USERNAME_PATTERN } from "../lib/auth";
import {
  readSessionStorage,
  removeSessionStorage,
  writeSessionStorage,
} from "../lib/format";
import { usePageSetup } from "../lib/tasteKit";

const TOKEN_KEY = "uniopinion:pendingVerificationToken";

const STEPS: StepItem[] = [
  {
    num: "01",
    title: "Email registered",
    meta: "Account credentials saved.",
    state: "done",
  },
  {
    num: "02",
    title: "Verification link opened",
    meta: "Valid for 30 minutes from signup.",
    state: "done",
  },
  {
    num: "03",
    title: "Set up your profile",
    meta: "Choose your username, university, and department to verify your email.",
    state: "current",
  },
];

type MatchedUniversity = {
  universityId: string;
  universityName: string;
  universityShortName: string;
};

type GateState =
  | { kind: "checking" }
  | {
      kind: "error";
      reason: "expired" | "missing";
      title: string;
      message: string;
    }
  | { kind: "ready"; token: string; matchedUniversity: MatchedUniversity | null };

function ShieldCheckIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 2.5 3.2 4.5v3.4c0 3 2 5 4.8 5.8 2.8-.8 4.8-2.8 4.8-5.8V4.5L8 2.5Z" />
      <path d="M6.1 8.1 7.4 9.4 10.1 6.7" />
    </svg>
  );
}

function LockIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" />
      <path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" />
    </svg>
  );
}

function WarningIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 2.4 13.8 12.8a.9.9 0 0 1-.8 1.3H3a.9.9 0 0 1-.8-1.3L8 2.4Z" />
      <path d="M8 6.2v3.3" />
      <path d="M8 11.7h.01" />
    </svg>
  );
}

type ChecklistRuleState = "idle" | "valid" | "invalid";

function UsernameRuleRow({
  state,
  label,
}: {
  state: ChecklistRuleState;
  label: string;
}) {
  if (state === "valid") {
    return (
      <li className="flex items-start gap-2 text-[13px] leading-[1.45] text-mint-ink">
        <span
          className="mt-0.5 inline-flex w-4 shrink-0 justify-center font-semibold text-success"
          aria-hidden="true"
        >
          ✓
        </span>
        <span>{label}</span>
      </li>
    );
  }

  if (state === "invalid") {
    return (
      <li className="flex items-start gap-2 text-[13px] leading-[1.45] font-medium text-danger">
        <span
          className="mt-0.5 inline-flex w-4 shrink-0 justify-center font-semibold text-danger"
          aria-hidden="true"
        >
          ✕
        </span>
        <span>{label}</span>
      </li>
    );
  }

  return (
    <li className="flex items-start gap-2 text-[13px] leading-[1.45] text-muted">
      <span
        className="mt-0.5 inline-flex w-4 shrink-0 justify-center text-muted"
        aria-hidden="true"
      >
        •
      </span>
      <span>{label}</span>
    </li>
  );
}

function getUsernameValidationError(trimmedUsername: string): string | undefined {
  if (!trimmedUsername) {
    return "Enter a username.";
  }
  if (/[^A-Za-z0-9._]/.test(trimmedUsername)) {
    return "Use only letters, numbers, dots (.), or underscores (_).";
  }
  if (trimmedUsername.length < 6) {
    return "Use at least 6 characters.";
  }
  if (!/[A-Za-z]/.test(trimmedUsername)) {
    return "Include at least one letter (a–z).";
  }
  if (!USERNAME_PATTERN.test(trimmedUsername)) {
    return "Use at least 6 characters with letters, numbers, dots (.), or underscores (_), including at least one letter.";
  }
  return undefined;
}

export function CompleteProfilePage() {
  usePageSetup("Complete your profile | UniOpinion");
  const navigate = useNavigate();

  const [gate, setGate] = useState<GateState>({ kind: "checking" });
  const [catalog, setCatalog] = useState<UniversityDepartmentItem[]>([]);
  const [catalogState, setCatalogState] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [catalogRetryCount, setCatalogRetryCount] = useState(0);

  const [username, setUsername] = useState("");
  const [universityId, setUniversityId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [errors, setErrors] = useState<{
    username?: string;
    universityId?: string;
    departmentId?: string;
  }>({});
  const [status, setStatus] = useState<{ message: string; state: StatusState }>({
    message: "",
    state: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const usernameRef = useRef<HTMLInputElement>(null);
  const universityRef = useRef<HTMLSelectElement>(null);
  const departmentRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function initialize(): Promise<void> {
      const params = new URLSearchParams(window.location.search);
      const urlToken = params.get("token")?.trim() || "";
      if (urlToken) {
        window.history.replaceState(null, "", window.location.pathname);
        writeSessionStorage(TOKEN_KEY, urlToken);
      }

      const token = urlToken || readSessionStorage(TOKEN_KEY);
      if (token) {
        try {
          const verification = await postJson<{
            matchedUniversity?: MatchedUniversity | null;
          }>(
            "/api/auth/verify-email",
            { token },
            "Verification link is invalid or expired.",
          );
          if (!cancelled) {
            setGate({
              kind: "ready",
              token,
              matchedUniversity: verification.matchedUniversity ?? null,
            });
          }
          return;
        } catch (error) {
          removeSessionStorage(TOKEN_KEY);
          if (!cancelled) {
            setGate({
              kind: "error",
              reason: "expired",
              title: "This verification link is no longer active",
              message:
                error instanceof Error
                  ? error.message
                  : "Verification links expire after 30 minutes and incomplete signups are cleared automatically.",
            });
          }
          return;
        }
      }

      try {
        const user = await getCurrentUser();
        if (!cancelled && user?.isProfileComplete) {
          navigate("/posts", { replace: true });
          return;
        }
      } catch {
        // Fall through to missing token gate.
      }

      if (!cancelled) {
        setGate({
          kind: "error",
          reason: "missing",
          title: "Verification link required",
          message:
            "Open the verification link from your email within 30 minutes of signing up to finish setting up your profile.",
        });
      }
    }

    void initialize();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  useEffect(() => {
    if (gate.kind !== "ready") return;
    if (catalogRetryCount === 0) {
      usernameRef.current?.focus();
    }

    let cancelled = false;
    setCatalogState("loading");
    void getUniversityDepartments()
      .then((items) => {
        if (cancelled) return;
        setCatalog(items);
        setCatalogState("ready");
        if (gate.matchedUniversity?.universityId) {
          const hasMatch = items.some(
            (i) => i.universityId === gate.matchedUniversity?.universityId,
          );
          if (hasMatch) {
            setUniversityId(gate.matchedUniversity.universityId);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setCatalogState("error");
      });

    return () => {
      cancelled = true;
    };
  }, [gate, catalogRetryCount]);

  const universities = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of catalog) {
      if (!map.has(item.universityId)) {
        map.set(item.universityId, `${item.universityName} (${item.universityShortName})`);
      }
    }
    return [...map.entries()];
  }, [catalog]);

  const departments = useMemo(
    () => catalog.filter((item) => item.universityId === universityId),
    [catalog, universityId],
  );

  const lockedUniversity =
    gate.kind === "ready" ? gate.matchedUniversity : null;
  const lockedAvailable = Boolean(
    lockedUniversity &&
      universities.some(([id]) => id === lockedUniversity.universityId),
  );

  const trimmedUsername = username.trim();
  const hasMinLength = trimmedUsername.length >= 6;
  const hasLetter = /[A-Za-z]/.test(trimmedUsername);
  const hasInvalidChar =
    trimmedUsername.length > 0 && /[^A-Za-z0-9._]/.test(trimmedUsername);
  const hasValidChars = trimmedUsername.length > 0 && !hasInvalidChar;

  const minLengthState: ChecklistRuleState = hasMinLength
    ? "valid"
    : hasAttemptedSubmit
      ? "invalid"
      : "idle";
  const letterState: ChecklistRuleState = hasLetter
    ? "valid"
    : hasAttemptedSubmit
      ? "invalid"
      : "idle";
  const allowedCharsState: ChecklistRuleState = hasValidChars
    ? "valid"
    : hasInvalidChar || hasAttemptedSubmit
      ? "invalid"
      : "idle";

  const universityHelp =
    catalogState === "loading"
      ? "Loading universities…"
      : catalogState === "error"
        ? undefined
        : universities.length === 0
          ? "Registration is unavailable until active university departments are added."
          : "You can verify a university email anytime later.";

  const departmentHelp =
    universityId && catalogState === "ready" && departments.length === 0
      ? "This university has no active departments available."
      : undefined;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (gate.kind !== "ready") return;

    setHasAttemptedSubmit(true);

    const fieldErrors: {
      username?: string;
      universityId?: string;
      departmentId?: string;
    } = {};

    const usernameError = getUsernameValidationError(trimmedUsername);
    if (usernameError) {
      fieldErrors.username = usernameError;
    }
    if (!universityId) {
      fieldErrors.universityId = "Choose your university.";
    }
    if (!departmentId) {
      fieldErrors.departmentId = "Choose your department.";
    }

    setErrors(fieldErrors);
    const errorCount = Object.keys(fieldErrors).length;
    if (errorCount > 0) {
      setStatus({ message: formatValidationSummary(errorCount), state: "error" });
      if (fieldErrors.username) usernameRef.current?.focus();
      else if (fieldErrors.universityId) universityRef.current?.focus();
      else departmentRef.current?.focus();
      return;
    }

    const association = catalog.find(
      (item) =>
        item.universityId === universityId && item.departmentId === departmentId,
    );
    if (!association) {
      setStatus({
        message:
          "That department is not available at the selected university. Choose both again.",
        state: "error",
      });
      return;
    }

    setSubmitting(true);
    setStatus({ message: "Verifying email and saving your profile.", state: "" });

    try {
      await postJson(
        "/api/auth/complete-profile",
        {
          token: gate.token,
          username: trimmedUsername,
          universityDepartmentId: association.universityDepartmentId,
        },
        "Profile could not be completed.",
      );
      removeSessionStorage(TOKEN_KEY);
      setStatus({
        message: "Email verified and profile completed. Opening reviews.",
        state: "success",
      });
      navigate("/posts", { replace: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Profile could not be completed.";
      if (/verification (link|token)/i.test(message)) {
        removeSessionStorage(TOKEN_KEY);
        setGate({
          kind: "error",
          reason: "expired",
          title: "This verification link is no longer active",
          message,
        });
        return;
      }
      if (/username/i.test(message)) {
        setErrors((prev) => ({
          ...prev,
          username: /already in use/i.test(message)
            ? "That username is already taken. Try another."
            : message,
        }));
        setStatus({ message: "", state: "" });
        usernameRef.current?.focus();
        setSubmitting(false);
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
                  removeSessionStorage(TOKEN_KEY);
                  navigate("/", { replace: true });
                }}
              >
                Cancel
              </button>
            ) : null
          }
        />
      }
      headingId="complete-profile-h"
      notice="Step 3 of 3 · Final step"
      title="Finish setting up your profile"
      lead="Choose your anonymous handle and campus once. Submitting verifies your email and activates your account — links expire after 30 minutes."
      stepsLabel="Account setup progress"
      steps={STEPS}
      mobileStepHint="Final step"
    >
      {gate.kind === "checking" ? (
        <div
          className="flex flex-col gap-4"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >
          <h2 className="text-[24px] leading-[1.2]">
            Checking your verification link
          </h2>
          <p className="text-[14px] leading-[1.45] text-muted">
            Hold on while we verify your link and load your profile setup.
          </p>
          <div className="flex flex-col gap-3 pt-1" aria-hidden="true">
            <div className="shimmer-card h-12 w-full rounded-[var(--r-sm)]" />
            <div className="shimmer-card h-24 w-full rounded-[var(--r-md)]" />
            <div className="shimmer-card h-12 w-full rounded-[var(--r-sm)]" />
          </div>
        </div>
      ) : gate.kind === "error" ? (
        <div className="flex flex-col gap-4" role="status" aria-live="polite">
          <div>
            <span className="inline-flex items-center rounded-[var(--r-sm)] bg-[#a22d25]/10 px-2.5 py-1 text-[12px] font-medium text-danger">
              {gate.reason === "expired" ? "Link expired" : "Link required"}
            </span>
          </div>
          <h2 className="text-[24px] leading-[1.2] text-ink">{gate.title}</h2>
          <p className="text-[14px] leading-[1.55] text-muted">
            {gate.reason === "expired"
              ? "Verification links expire after 30 minutes and incomplete signups are cleared automatically. Create your account again to get a fresh link."
              : gate.message}
          </p>
          <div className="flex flex-wrap gap-3 pt-1 max-sm:flex-col max-sm:items-stretch">
            <Link className="btn btn--primary max-sm:w-full" to="/#signup">
              Create account again
            </Link>
            <Link className="btn btn--secondary max-sm:w-full" to="/">
              Back to sign in
            </Link>
          </div>
        </div>
      ) : (
        <div>
          <div className="account-auth__head flex flex-col gap-1">
            <h2>Choose your username and campus</h2>
          </div>

          <form
            className="account-form mt-6 flex flex-col gap-5"
            id="complete-profile-form"
            noValidate
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
          >
            <div className="flex flex-col gap-3">
              <FormField
                id="profile-username"
                name="username"
                label="Username"
                type="text"
                placeholder="e.g. quiet_owl_42"
                autoComplete="username"
                minLength={6}
                required
                inputRef={usernameRef}
                value={username}
                error={errors.username}
                extraDescribedBy="profile-username-rules"
                onChange={(event) => {
                  const next = event.target.value;
                  setUsername(next);
                  if (errors.username) {
                    const nextTrimmed = next.trim();
                    if (USERNAME_PATTERN.test(nextTrimmed)) {
                      setErrors((prev) => ({ ...prev, username: undefined }));
                    }
                  }
                }}
              />

              <div
                id="profile-username-rules"
                className="flex flex-col gap-2.5 rounded-[var(--r-md)] border border-[var(--line)] bg-surface/75 px-3.5 py-3"
              >
                <div className="flex items-start gap-2 text-[13px] leading-[1.45] text-muted">
                  <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  <span>
                    <strong className="font-semibold text-ink">
                      Stay anonymous:
                    </strong>{" "}
                    Skip your real name, nickname, or student ID.
                  </span>
                </div>
                <ul
                  className="flex flex-col gap-1 border-t border-[var(--line)] pt-2"
                  aria-label="Username requirements"
                >
                  <UsernameRuleRow
                    state={minLengthState}
                    label="At least 6 characters"
                  />
                  <UsernameRuleRow
                    state={letterState}
                    label="Includes at least one letter (a–z)"
                  />
                  <UsernameRuleRow
                    state={allowedCharsState}
                    label="Only letters, numbers, dots (.), or underscores (_)"
                  />
                </ul>
                <div
                  className="profile-permanent-notice flex items-start gap-2 rounded-[var(--r-sm)] border px-2.5 py-2 text-[13px] leading-[1.45]"
                  role="note"
                >
                  <WarningIcon className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <strong className="font-semibold">Keep it respectful:</strong>{" "}
                    Avoid vulgar, offensive, or inappropriate usernames — accounts
                    that break this rule may be banned.
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4 border-t border-[var(--line)] pt-5">
              <h3 className="font-sans text-[15px] font-semibold leading-[1.3] tracking-normal text-ink">
                Campus
              </h3>

              <div
                className="profile-permanent-notice flex items-start gap-2 rounded-[var(--r-md)] border px-3.5 py-2.5 text-[13.5px] leading-[1.45]"
                data-state={lockedUniversity ? "matched" : undefined}
                role="note"
              >
                {lockedUniversity ? (
                  <>
                    <ShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>
                      <strong className="font-semibold">
                        Matched via {lockedUniversity.universityShortName} email:
                      </strong>{" "}
                      Your university is auto-locked and student affiliation
                      verifies on submit. Department locks after setup.
                    </span>
                  </>
                ) : (
                  <>
                    <LockIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      <strong className="font-semibold">Permanent choice:</strong>{" "}
                      University and department lock after setup.
                    </span>
                  </>
                )}
              </div>

              {catalogState === "error" ? (
                <div
                  className="flex items-center justify-between gap-3 rounded-[var(--r-md)] border border-[#a22d25]/35 bg-[#a22d25]/5 px-3.5 py-2.5"
                  role="alert"
                >
                  <span className="text-[13.5px] leading-[1.45] text-danger">
                    Couldn't load universities. Check your connection and try
                    again.
                  </span>
                  <button
                    type="button"
                    className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[var(--r-sm)] border border-[var(--line-strong)] bg-bg px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-surface"
                    onClick={() => setCatalogRetryCount((n) => n + 1)}
                  >
                    Retry
                  </button>
                </div>
              ) : null}

              {lockedUniversity ? (
                <div className="field flex flex-col gap-2">
                  <span
                    className="text-[14px] font-medium text-ink"
                    id="profile-university-label"
                  >
                    University
                  </span>
                  <div
                    className="flex min-h-[48px] items-center justify-between gap-2 rounded-[var(--r-sm)] border border-[var(--line)] bg-surface/75 px-3.5 py-2.5 text-[15px] leading-[1.35]"
                    aria-labelledby="profile-university-label"
                  >
                    <span className="min-w-0 font-medium text-ink">
                      {lockedUniversity.universityName} (
                      {lockedUniversity.universityShortName})
                    </span>
                    <LockIcon className="h-4 w-4 shrink-0 text-muted" />
                  </div>
                  {catalogState === "ready" && !lockedAvailable ? (
                    <p className="field__error text-[14px] leading-[1.4]">
                      Your matched university has no active departments
                      configured yet. Please contact an administrator.
                    </p>
                  ) : null}
                </div>
              ) : (
                <SelectField
                  id="profile-university"
                  name="universityId"
                  label="University"
                  required
                  selectRef={universityRef}
                  disabled={
                    catalogState !== "ready" || universities.length === 0
                  }
                  value={universityId}
                  error={errors.universityId}
                  help={universityHelp}
                  onChange={(event) => {
                    setUniversityId(event.target.value);
                    setDepartmentId("");
                    setErrors((prev) => ({
                      ...prev,
                      universityId: undefined,
                      departmentId: undefined,
                    }));
                  }}
                >
                  {catalogState === "loading" ? (
                    <option value="">Loading universities…</option>
                  ) : catalogState === "error" ? (
                    <option value="">Universities unavailable</option>
                  ) : universities.length === 0 ? (
                    <option value="">No active universities available</option>
                  ) : (
                    <>
                      <option value="">Choose a university</option>
                      {universities.map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </>
                  )}
                </SelectField>
              )}

              <SelectField
                id="profile-department"
                name="departmentId"
                label="Department"
                required
                selectRef={departmentRef}
                disabled={
                  catalogState !== "ready" ||
                  !universityId ||
                  departments.length === 0
                }
                value={departmentId}
                error={errors.departmentId}
                help={departmentHelp}
                onChange={(event) => {
                  setDepartmentId(event.target.value);
                  setErrors((prev) => ({ ...prev, departmentId: undefined }));
                }}
              >
                {catalogState === "loading" ? (
                  <option value="">Loading departments…</option>
                ) : !universityId ? (
                  <option value="">Choose a university first</option>
                ) : departments.length === 0 ? (
                  <option value="">No active departments available</option>
                ) : (
                  <>
                    <option value="">Choose a department</option>
                    {departments.map((dept) => (
                      <option key={dept.departmentId} value={dept.departmentId}>
                        {dept.departmentName} ({dept.departmentAbbreviation})
                      </option>
                    ))}
                  </>
                )}
              </SelectField>
            </div>

            <button
              className="btn btn--primary account-submit"
              type="submit"
              disabled={
                submitting ||
                catalogState !== "ready" ||
                !universityId ||
                !departmentId
              }
            >
              {submitting ? "Saving profile…" : "Complete profile"}
            </button>

            <FormStatus message={status.message} state={status.state} />
          </form>
        </div>
      )}
    </AccountShell>
  );
}
