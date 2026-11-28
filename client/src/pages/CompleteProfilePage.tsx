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

const TOKEN_KEY = "chirpy:pendingVerificationToken";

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
    title: "Verify and finish profile",
    meta: "Set username, university, and department to verify your email.",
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
  | { kind: "error"; title: string; message: string }
  | { kind: "ready"; token: string; matchedUniversity: MatchedUniversity | null };

export function CompleteProfilePage() {
  usePageSetup("Complete your profile | Chirpy");
  const navigate = useNavigate();

  const [gate, setGate] = useState<GateState>({ kind: "checking" });
  const [catalog, setCatalog] = useState<UniversityDepartmentItem[]>([]);
  const [catalogState, setCatalogState] = useState<"loading" | "ready" | "error">(
    "loading",
  );

  const [username, setUsername] = useState("");
  const [universityId, setUniversityId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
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
              title: "Verification link expired or invalid",
              message:
                error instanceof Error
                  ? error.message
                  : "Verification link is invalid or expired.",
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
          title: "Verification link required",
          message:
            "Open the verification link from your email within 30 minutes of signing up to complete your profile.",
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
    usernameRef.current?.focus();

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
  }, [gate]);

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

  const universityHelp =
    catalogState === "loading"
      ? "Choose your university first."
      : catalogState === "error"
        ? "University options could not be loaded. Reload the page to try again."
        : universities.length === 0
          ? "Registration is unavailable until active university departments are added."
          : lockedUniversity
            ? lockedAvailable
              ? "Auto-selected and locked from your institutional email. Your student affiliation will verify automatically."
              : "Your matched university has no active departments configured yet. Please contact an administrator."
            : "Choose your university carefully — it cannot be changed after completing your profile.";

  const departmentHelp = !universityId
    ? "Choose a department offered by your university."
    : departments.length === 0
      ? "This university has no active departments available."
      : "Choose a department offered by your university. This cannot be changed later.";

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (gate.kind !== "ready") return;

    const trimmedUsername = username.trim();
    const fieldErrors: {
      username?: string;
      universityId?: string;
      departmentId?: string;
    } = {};

    if (!trimmedUsername) {
      fieldErrors.username = "Enter a username.";
    } else if (!USERNAME_PATTERN.test(trimmedUsername)) {
      fieldErrors.username =
        "Use at least 6 characters: letters, numbers, dots, or underscores, with at least one letter.";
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
          title: "Verification link expired or invalid",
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
      notice="Step 3 of 3 · Required before continuing"
      title="Complete your student profile"
      lead="Pick your username, university, and department once. Your email is verified when you submit this form. Incomplete signups expire after 30 minutes."
      stepsLabel="Account setup progress"
      steps={STEPS}
    >
      {gate.kind !== "ready" ? (
        <div className="flex flex-col gap-4" role="status" aria-live="polite">
          <h2 className="text-[24px] leading-[1.2]">
            {gate.kind === "checking"
              ? "Checking your verification link"
              : gate.title}
          </h2>
          <FormStatus
            message={
              gate.kind === "checking"
                ? "Please wait while we check your link and load your profile form."
                : gate.message
            }
            state={gate.kind === "error" ? "error" : ""}
          />
          {gate.kind === "error" ? (
            <div>
              <Link className="btn btn--primary max-sm:w-full" to="/">
                Return to sign in
              </Link>
            </div>
          ) : null}
        </div>
      ) : (
        <div>
          <div className="account-auth__head flex flex-col gap-1">
            <h2>Choose your username and campus</h2>
          </div>

          <form
            className="account-form mt-6 flex flex-col gap-4"
            id="complete-profile-form"
            noValidate
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
          >
            <FormField
              id="profile-username"
              name="username"
              label="Username"
              type="text"
              autoComplete="username"
              minLength={6}
              required
              inputRef={usernameRef}
              value={username}
              error={errors.username}
              help="At least 6 characters: letters, numbers, dots, or underscores. Must include a letter."
              onChange={(event) => {
                const next = event.target.value;
                setUsername(next);
                if (errors.username && USERNAME_PATTERN.test(next.trim())) {
                  setErrors((prev) => ({ ...prev, username: undefined }));
                }
              }}
            />

            <div
              className="profile-permanent-notice rounded-sm border px-3.5 py-3 text-[14px] leading-[1.45]"
              data-state={lockedUniversity ? "matched" : undefined}
              role="note"
            >
              {lockedUniversity ? (
                <>
                  <strong>
                    Institutional email verified ({lockedUniversity.universityShortName}):{" "}
                  </strong>
                  Your university is locked to {lockedUniversity.universityName}{" "}
                  and your student affiliation will verify automatically. Your
                  department cannot be changed later.
                </>
              ) : (
                <>
                  <strong>Permanent choice: </strong>
                  Your university and department cannot be changed after completing
                  your profile. Choose carefully — you can verify your university
                  email anytime later.
                </>
              )}
            </div>

            <SelectField
              id="profile-university"
              name="universityId"
              label="University"
              required
              selectRef={universityRef}
              disabled={
                catalogState !== "ready" ||
                universities.length === 0 ||
                Boolean(lockedUniversity)
              }
              value={universityId}
              error={errors.universityId}
              help={universityHelp}
              onChange={(event) => {
                setUniversityId(event.target.value);
                setDepartmentId("");
                setErrors((prev) => ({ ...prev, universityId: undefined }));
              }}
            >
              {catalogState === "loading" ? (
                <option value="">Loading universities</option>
              ) : catalogState === "error" ? (
                <option value="">Universities could not be loaded</option>
              ) : universities.length === 0 ? (
                <option value="">No active universities available</option>
              ) : lockedUniversity && !lockedAvailable ? (
                <option value="">
                  {lockedUniversity.universityName || "Matched university unavailable"}
                </option>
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

            <SelectField
              id="profile-department"
              name="departmentId"
              label="Department"
              required
              selectRef={departmentRef}
              disabled={!universityId || departments.length === 0}
              value={departmentId}
              error={errors.departmentId}
              help={departmentHelp}
              onChange={(event) => {
                setDepartmentId(event.target.value);
                setErrors((prev) => ({ ...prev, departmentId: undefined }));
              }}
            >
              {!universityId ? (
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

            <button
              className="btn btn--primary account-submit"
              type="submit"
              disabled={submitting || !universityId || !departmentId}
            >
              Complete profile
            </button>

            <FormStatus message={status.message} state={status.state} />
          </form>
        </div>
      )}
    </AccountShell>
  );
}
