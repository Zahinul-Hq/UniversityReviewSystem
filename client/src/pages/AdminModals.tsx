import { useEffect, useState, type FormEvent } from "react";
import {
  ConfirmDialog,
  useDialogSync,
  type ConfirmModalState,
} from "../components/ConfirmDialog";
import { patchJson, postJson } from "../lib/api";

export type { ConfirmModalState };

export type AdminUniversity = {
  universityId: string;
  name: string;
  shortName: string;
  universityType?: string;
  eduMailDomains?: string[];
  isActive?: boolean;
  departmentsCount?: number;
};

export type AdminDepartment = {
  departmentId: string;
  name: string;
  abbreviation: string;
  departmentType: string;
  isActive?: boolean;
};

export type AdminTag = {
  tagId: string;
  name: string;
  description: string;
  longDescription?: string | null;
  ratingRubric?: Record<string, string> | null;
  displayOrder: number;
  isActive: boolean;
};

const INPUT_CLASS =
  "h-[40px] w-full rounded-[var(--r-sm)] border border-[var(--line)] bg-white px-[var(--s-3)] font-sans text-[length:var(--t-small)] text-ink outline-none transition-[border-color,box-shadow] duration-150 focus:border-ink focus:shadow-[0_0_0_2px_rgba(35,35,35,0.1)]";

const TEXTAREA_CLASS =
  "w-full rounded-[var(--r-sm)] border border-[var(--line)] bg-white px-[var(--s-3)] py-[var(--s-2)] font-sans text-[length:var(--t-small)] text-ink outline-none transition-[border-color,box-shadow] duration-150 focus:border-ink focus:shadow-[0_0_0_2px_rgba(35,35,35,0.1)]";

const LABEL_CLASS =
  "text-[12px] font-semibold uppercase tracking-[0.04em] text-muted";

type AdminConfirmDialogProps = {
  modal: ConfirmModalState | null;
  onClose: () => void;
};

export function AdminConfirmDialog({
  modal,
  onClose,
}: AdminConfirmDialogProps) {
  return (
    <ConfirmDialog
      modal={modal}
      onClose={onClose}
      dialogId="admin-confirm-dialog"
    />
  );
}

type AdminUniversityDialogProps = {
  open: boolean;
  university: AdminUniversity | null;
  onClose: () => void;
  onSaved: (message: string) => void;
};

export function AdminUniversityDialog({
  open,
  university,
  onClose,
  onSaved,
}: AdminUniversityDialogProps) {
  const dialogRef = useDialogSync(open, onClose);
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [universityType, setUniversityType] = useState("Public");
  const [domains, setDomains] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    if (university) {
      setName(university.name);
      setShortName(university.shortName);
      setUniversityType(university.universityType || "Public");
      setDomains(
        Array.isArray(university.eduMailDomains)
          ? university.eduMailDomains.join(", ")
          : "",
      );
      setIsActive(university.isActive !== false);
    } else {
      setName("");
      setShortName("");
      setUniversityType("Public");
      setDomains("");
      setIsActive(true);
    }
  }, [open, university]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const payload = {
      name: name.trim(),
      shortName: shortName.trim(),
      universityType,
      eduMailDomains: domains
        .split(/[,\s;]+/)
        .map((d) => d.trim())
        .filter(Boolean),
      isActive,
    };

    try {
      if (university) {
        await patchJson(
          `/api/admin/universities/${encodeURIComponent(university.universityId)}`,
          payload,
        );
        onClose();
        onSaved("University updated successfully");
      } else {
        await postJson("/api/admin/universities", payload);
        onClose();
        onSaved("University created successfully");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save university.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      id="admin-uni-dialog"
      className="uniopinion-dialog w-[90%] max-w-[480px] rounded-[var(--r-lg)] border-0 bg-transparent p-0 shadow-[0_20px_40px_rgba(0,0,0,0.15)]"
    >
      <form
        id="uni-form"
        className="flex flex-col gap-[var(--s-4)] rounded-[var(--r-lg)] border border-[var(--line)] bg-white p-[var(--s-6)]"
        noValidate
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        <h3
          id="uni-dialog-title"
          className="font-display text-[length:var(--t-h2)] font-bold tracking-[-0.03em]"
        >
          {university ? "Edit University" : "Add University"}
        </h3>

        <div className="flex flex-col gap-[var(--s-1)]">
          <label htmlFor="uni-name-input" className={LABEL_CLASS}>
            University Full Name
          </label>
          <input
            type="text"
            id="uni-name-input"
            className={INPUT_CLASS}
            placeholder="e.g. BRAC University"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-[var(--s-1)]">
          <label htmlFor="uni-shortname-input" className={LABEL_CLASS}>
            Short Name / Acronym
          </label>
          <input
            type="text"
            id="uni-shortname-input"
            className={INPUT_CLASS}
            placeholder="e.g. BRACU"
            required
            value={shortName}
            onChange={(event) => setShortName(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-[var(--s-1)]">
          <label htmlFor="uni-type-input" className={LABEL_CLASS}>
            University Type
          </label>
          <select
            id="uni-type-input"
            className={INPUT_CLASS}
            required
            value={universityType}
            onChange={(event) => setUniversityType(event.target.value)}
          >
            <option value="Public">Public</option>
            <option value="Private">Private</option>
            <option value="International">International</option>
          </select>
        </div>

        <div className="flex flex-col gap-[var(--s-1)]">
          <label htmlFor="uni-domains-input" className={LABEL_CLASS}>
            Institutional Email Root Domains (comma-separated)
          </label>
          <input
            type="text"
            id="uni-domains-input"
            className={INPUT_CLASS}
            placeholder="e.g. bracu.ac.bd (matches @bracu.ac.bd & @*.bracu.ac.bd)"
            value={domains}
            onChange={(event) => setDomains(event.target.value)}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-[var(--s-2)] text-[length:var(--t-small)] text-ink">
          <input
            type="checkbox"
            id="uni-active-input"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
          />
          Active (visible to students)
        </label>

        {error ? (
          <p
            className="rounded-[var(--r-sm)] bg-[#fee2e2] px-[var(--s-3)] py-[var(--s-2)] text-[length:var(--t-small)] text-[#b91c1c]"
            id="uni-dialog-error"
          >
            {error}
          </p>
        ) : null}

        <div className="mt-[var(--s-2)] flex items-center justify-end gap-[var(--s-3)]">
          <button
            type="button"
            className="btn btn--secondary"
            id="uni-cancel-btn"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            id="uni-save-btn"
            disabled={saving}
          >
            Save University
          </button>
        </div>
      </form>
    </dialog>
  );
}

type AdminDepartmentDialogProps = {
  open: boolean;
  department: AdminDepartment | null;
  onClose: () => void;
  onSaved: (message: string) => void;
};

export function AdminDepartmentDialog({
  open,
  department,
  onClose,
  onSaved,
}: AdminDepartmentDialogProps) {
  const dialogRef = useDialogSync(open, onClose);
  const [name, setName] = useState("");
  const [abbreviation, setAbbreviation] = useState("");
  const [departmentType, setDepartmentType] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    if (department) {
      setName(department.name);
      setAbbreviation(department.abbreviation);
      setDepartmentType(department.departmentType);
      setIsActive(department.isActive !== false);
    } else {
      setName("");
      setAbbreviation("");
      setDepartmentType("");
      setIsActive(true);
    }
  }, [open, department]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    const payload = {
      name: name.trim(),
      abbreviation: abbreviation.trim(),
      departmentType: departmentType.trim(),
      isActive,
    };

    try {
      if (department) {
        await patchJson(
          `/api/admin/departments/${encodeURIComponent(department.departmentId)}`,
          payload,
        );
        onClose();
        onSaved("Department updated successfully");
      } else {
        await postJson("/api/admin/departments", payload);
        onClose();
        onSaved("Department created successfully");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save department.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      id="admin-dept-dialog"
      className="uniopinion-dialog w-[90%] max-w-[480px] rounded-[var(--r-lg)] border-0 bg-transparent p-0 shadow-[0_20px_40px_rgba(0,0,0,0.15)]"
    >
      <form
        id="dept-form"
        className="flex flex-col gap-[var(--s-4)] rounded-[var(--r-lg)] border border-[var(--line)] bg-white p-[var(--s-6)]"
        noValidate
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        <h3
          id="dept-dialog-title"
          className="font-display text-[length:var(--t-h2)] font-bold tracking-[-0.03em]"
        >
          {department ? "Edit Department" : "Add Department"}
        </h3>

        <div className="flex flex-col gap-[var(--s-1)]">
          <label htmlFor="dept-name-input" className={LABEL_CLASS}>
            Department Name
          </label>
          <input
            type="text"
            id="dept-name-input"
            className={INPUT_CLASS}
            placeholder="e.g. Computer Science"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-[var(--s-1)]">
          <label htmlFor="dept-abbrev-input" className={LABEL_CLASS}>
            Abbreviation
          </label>
          <input
            type="text"
            id="dept-abbrev-input"
            className={INPUT_CLASS}
            placeholder="e.g. CS"
            required
            value={abbreviation}
            onChange={(event) => setAbbreviation(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-[var(--s-1)]">
          <label htmlFor="dept-type-input" className={LABEL_CLASS}>
            Department Type
          </label>
          <input
            type="text"
            id="dept-type-input"
            className={INPUT_CLASS}
            placeholder="e.g. Engineering, Science, Business"
            required
            value={departmentType}
            onChange={(event) => setDepartmentType(event.target.value)}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-[var(--s-2)] text-[length:var(--t-small)] text-ink">
          <input
            type="checkbox"
            id="dept-active-input"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
          />
          Active (available during profile setup)
        </label>

        {error ? (
          <p
            className="rounded-[var(--r-sm)] bg-[#fee2e2] px-[var(--s-3)] py-[var(--s-2)] text-[length:var(--t-small)] text-[#b91c1c]"
            id="dept-dialog-error"
          >
            {error}
          </p>
        ) : null}

        <div className="mt-[var(--s-2)] flex items-center justify-end gap-[var(--s-3)]">
          <button
            type="button"
            className="btn btn--secondary"
            id="dept-cancel-btn"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            id="dept-save-btn"
            disabled={saving}
          >
            Save Department
          </button>
        </div>
      </form>
    </dialog>
  );
}

const RUBRIC_LABELS: [string, string, string][] = [
  ["1", "1 · Major gap", "What a 1 means for this category..."],
  ["2", "2 · Below standard", "What a 2 means for this category..."],
  ["3", "3 · Mixed / Adequate", "What a 3 means for this category..."],
  ["4", "4 · Strong", "What a 4 means for this category..."],
  ["5", "5 · Standout strength", "What a 5 means for this category..."],
];

type AdminTagDialogProps = {
  open: boolean;
  tag: AdminTag | null;
  onClose: () => void;
  onSaved: (message: string) => void;
};

export function AdminTagDialog({
  open,
  tag,
  onClose,
  onSaved,
}: AdminTagDialogProps) {
  const dialogRef = useDialogSync(open, onClose);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [longDescription, setLongDescription] = useState("");
  const [displayOrder, setDisplayOrder] = useState("1");
  const [isActive, setIsActive] = useState(true);
  const [rubric, setRubric] = useState<Record<string, string>>({
    "1": "",
    "2": "",
    "3": "",
    "4": "",
    "5": "",
  });
  const [rubricOpen, setRubricOpen] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    if (tag) {
      setName(tag.name);
      setDescription(tag.description || "");
      setLongDescription(tag.longDescription || "");
      setDisplayOrder(String(tag.displayOrder));
      setIsActive(Boolean(tag.isActive));
      const existing = tag.ratingRubric || null;
      setRubric({
        "1": typeof existing?.["1"] === "string" ? existing["1"] : "",
        "2": typeof existing?.["2"] === "string" ? existing["2"] : "",
        "3": typeof existing?.["3"] === "string" ? existing["3"] : "",
        "4": typeof existing?.["4"] === "string" ? existing["4"] : "",
        "5": typeof existing?.["5"] === "string" ? existing["5"] : "",
      });
      setRubricOpen(Boolean(existing));
    } else {
      setName("");
      setDescription("");
      setLongDescription("");
      setDisplayOrder("1");
      setIsActive(true);
      setRubric({ "1": "", "2": "", "3": "", "4": "", "5": "" });
      setRubricOpen(false);
    }
  }, [open, tag]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const trimmedRubric: Record<string, string> = {};
    let filledCount = 0;
    for (const [key] of RUBRIC_LABELS) {
      const val = (rubric[key] || "").trim();
      trimmedRubric[key] = val;
      if (val.length > 0) filledCount += 1;
    }

    if (filledCount > 0 && filledCount < 5) {
      setError(
        "Provide descriptions for all 5 rating stops (1 to 5) or leave all 5 blank.",
      );
      return;
    }

    setSaving(true);
    const payload = {
      name: name.trim(),
      description: description.trim(),
      longDescription: longDescription.trim(),
      ratingRubric: filledCount === 5 ? trimmedRubric : null,
      displayOrder: parseInt(displayOrder, 10),
      isActive,
    };

    try {
      if (tag) {
        await patchJson(
          `/api/admin/tags/${encodeURIComponent(tag.tagId)}`,
          payload,
        );
        onClose();
        onSaved("Tag updated successfully");
      } else {
        await postJson("/api/admin/tags", payload);
        onClose();
        onSaved("Tag created successfully");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save tag.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      id="admin-tag-dialog"
      className="uniopinion-dialog w-[90%] max-w-[600px] rounded-[var(--r-lg)] border-0 bg-transparent p-0 shadow-[0_20px_40px_rgba(0,0,0,0.15)]"
    >
      <form
        id="tag-form"
        className="flex max-h-[min(88vh,780px)] flex-col gap-[var(--s-4)] overflow-y-auto rounded-[var(--r-lg)] border border-[var(--line)] bg-white p-[var(--s-6)]"
        noValidate
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        <h3
          id="tag-dialog-title"
          className="font-display text-[length:var(--t-h2)] font-bold tracking-[-0.03em]"
        >
          {tag ? "Edit Review Tag" : "Add Review Tag"}
        </h3>

        <div className="flex flex-col gap-[var(--s-1)]">
          <label htmlFor="tag-name-input" className={LABEL_CLASS}>
            Tag Name
          </label>
          <input
            type="text"
            id="tag-name-input"
            className={INPUT_CLASS}
            placeholder="e.g. Campus Culture"
            maxLength={50}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-[var(--s-1)]">
          <label htmlFor="tag-desc-input" className={LABEL_CLASS}>
            Short Description (1 line — Ratings &amp; Sidebar)
          </label>
          <textarea
            id="tag-desc-input"
            className={TEXTAREA_CLASS}
            rows={2}
            maxLength={200}
            placeholder="Concise 1-line summary shown under the tag..."
            required
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-[var(--s-1)]">
          <label htmlFor="tag-long-desc-input" className={LABEL_CLASS}>
            Scope Chips &amp; Boundary Note (Rate University guidance)
          </label>
          <textarea
            id="tag-long-desc-input"
            className={TEXTAREA_CLASS}
            rows={3}
            maxLength={800}
            placeholder="Separate scope chips with | and optional boundary note after || (e.g. Lab quality | Fair exams || Clubs belong under Extra-curricular.)"
            value={longDescription}
            onChange={(event) => setLongDescription(event.target.value)}
          />
        </div>

        <details
          className="rounded-[var(--r-md)] border border-[var(--line)] bg-surface px-[var(--s-4)] py-[var(--s-3)]"
          id="tag-rubric-details"
          open={rubricOpen}
          onToggle={(event) => setRubricOpen(event.currentTarget.open)}
        >
          <summary className="cursor-pointer select-none text-[length:var(--t-small)] font-semibold text-ink">
            Custom 1–5 Rating Rubric (optional)
          </summary>
          <p className="mt-[var(--s-2)] text-[12px] text-muted">
            Tailor what stops 1–5 represent for this category. Leave all 5 blank
            to use the default impact scale.
          </p>
          <div className="mt-[var(--s-3)] flex flex-col gap-[var(--s-3)]">
            {RUBRIC_LABELS.map(([key, label, placeholder]) => (
              <div key={key} className="flex flex-col gap-[var(--s-1)]">
                <label htmlFor={`tag-rubric-${key}`} className={LABEL_CLASS}>
                  {label}
                </label>
                <input
                  type="text"
                  id={`tag-rubric-${key}`}
                  className={INPUT_CLASS}
                  maxLength={200}
                  placeholder={placeholder}
                  value={rubric[key] || ""}
                  onChange={(event) =>
                    setRubric((prev) => ({
                      ...prev,
                      [key]: event.target.value,
                    }))
                  }
                />
              </div>
            ))}
          </div>
        </details>

        <div className="flex flex-col gap-[var(--s-1)]">
          <label htmlFor="tag-order-input" className={LABEL_CLASS}>
            Display Order (Number)
          </label>
          <input
            type="number"
            id="tag-order-input"
            className={INPUT_CLASS}
            min={1}
            required
            value={displayOrder}
            onChange={(event) => setDisplayOrder(event.target.value)}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-[var(--s-2)] text-[length:var(--t-small)] text-ink">
          <input
            type="checkbox"
            id="tag-active-input"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
          />
          Active (visible to reviewers)
        </label>

        {error ? (
          <p
            className="rounded-[var(--r-sm)] bg-[#fee2e2] px-[var(--s-3)] py-[var(--s-2)] text-[length:var(--t-small)] text-[#b91c1c]"
            id="tag-dialog-error"
          >
            {error}
          </p>
        ) : null}

        <div className="mt-[var(--s-2)] flex items-center justify-end gap-[var(--s-3)]">
          <button
            type="button"
            className="btn btn--secondary"
            id="tag-cancel-btn"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            id="tag-save-btn"
            disabled={saving}
          >
            Save Tag
          </button>
        </div>
      </form>
    </dialog>
  );
}

const MAX_REJECTION_REASON_LENGTH = 500;

type AdminRejectPostDialogProps = {
  open: boolean;
  post: { postId: string; title: string | null } | null;
  onClose: () => void;
  onRejected: (message: string) => void;
};

export function AdminRejectPostDialog({
  open,
  post,
  onClose,
  onRejected,
}: AdminRejectPostDialogProps) {
  const dialogRef = useDialogSync(open, onClose);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReason("");
    setError("");
    setSaving(false);
  }, [open, post?.postId]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!post) return;
    setError("");
    setSaving(true);
    try {
      const trimmed = reason.trim();
      await postJson(
        `/api/admin/posts/${encodeURIComponent(post.postId)}/reject`,
        { reason: trimmed || undefined },
      );
      onClose();
      onRejected("Review rejected");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not reject review.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      id="admin-reject-dialog"
      aria-labelledby="reject-dialog-title"
      className="uniopinion-dialog w-[90%] max-w-[480px] rounded-[var(--r-lg)] border-0 bg-transparent p-0 shadow-[0_20px_40px_rgba(0,0,0,0.15)]"
    >
      <form
        className="flex flex-col gap-[var(--s-4)] rounded-[var(--r-lg)] border border-[var(--line)] bg-white p-[var(--s-6)]"
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        <div className="flex flex-col gap-1">
          <h3
            id="reject-dialog-title"
            className="font-display text-[length:var(--t-h2)] font-bold tracking-[-0.03em]"
          >
            Reject Review
          </h3>
          {post?.title ? (
            <p className="text-[length:var(--t-small)] font-medium text-ink">
              {post.title}
            </p>
          ) : null}
          <p className="text-[length:var(--t-small)] text-muted">
            Optionally explain what needs to change so the author can edit and
            resubmit.
          </p>
        </div>

        <div className="flex flex-col gap-[var(--s-1)]">
          <div className="flex items-center justify-between">
            <label htmlFor="reject-reason-input" className={LABEL_CLASS}>
              Rejection Reason (optional)
            </label>
            <span className="mono text-[12px] tabular-nums text-muted">
              {reason.length} / {MAX_REJECTION_REASON_LENGTH}
            </span>
          </div>
          <textarea
            id="reject-reason-input"
            rows={3}
            maxLength={MAX_REJECTION_REASON_LENGTH}
            className={TEXTAREA_CLASS}
            placeholder="e.g. Please avoid naming individual staff members or add specific course context."
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>

        {error ? (
          <p
            className="rounded-[var(--r-sm)] bg-[#fee2e2] px-[var(--s-3)] py-[var(--s-2)] text-[length:var(--t-small)] text-[#b91c1c]"
            id="reject-dialog-error"
          >
            {error}
          </p>
        ) : null}

        <div className="mt-[var(--s-2)] flex items-center justify-end gap-[var(--s-3)]">
          <button
            type="button"
            className="btn btn--secondary"
            id="reject-cancel-btn"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn--primary border-[#b91c1c] bg-[#b91c1c] text-white hover:border-[#991b1b] hover:bg-[#991b1b]"
            id="reject-confirm-btn"
            disabled={saving}
          >
            {saving ? "Rejecting..." : "Reject review"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
