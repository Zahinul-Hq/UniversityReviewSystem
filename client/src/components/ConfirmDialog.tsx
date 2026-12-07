import { useEffect, useRef } from "react";

export type ConfirmModalState = {
  title: string;
  message: string;
  onConfirm: () => Promise<void> | void;
};

export function useDialogSync(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handleClose = () => onClose();
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [onClose]);

  return ref;
}

type ConfirmDialogProps = {
  modal: ConfirmModalState | null;
  onClose: () => void;
  confirmLabel?: string;
  danger?: boolean;
  dialogId?: string;
};

export function ConfirmDialog({
  modal,
  onClose,
  confirmLabel = "Confirm",
  danger = false,
  dialogId = "confirm-dialog",
}: ConfirmDialogProps) {
  const dialogRef = useDialogSync(Boolean(modal), onClose);

  async function handleConfirm() {
    if (!modal) return;
    const action = modal.onConfirm;
    onClose();
    await action();
  }

  return (
    <dialog
      ref={dialogRef}
      id={dialogId}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      className="uniopinion-dialog w-[90%] max-w-[480px] rounded-[var(--r-lg)] border-0 bg-transparent p-0 shadow-[0_20px_40px_rgba(0,0,0,0.15)]"
    >
      <div className="flex flex-col gap-[var(--s-4)] rounded-[var(--r-lg)] border border-[var(--line)] bg-white p-[var(--s-6)]">
        <h3
          id="confirm-title"
          className="font-display text-[length:var(--t-h2)] font-bold tracking-[-0.03em]"
        >
          {modal?.title || "Confirm Action"}
        </h3>
        <p
          id="confirm-message"
          className="text-[length:var(--t-body)] leading-[1.5] text-muted"
        >
          {modal?.message || "Are you sure you want to proceed?"}
        </p>
        <div className="mt-[var(--s-2)] flex items-center justify-end gap-[var(--s-3)]">
          <button
            type="button"
            className="btn btn--secondary"
            id="confirm-cancel-btn"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className={
              danger
                ? "btn btn--primary border-[#b91c1c] bg-[#b91c1c] text-white hover:border-[#991b1b] hover:bg-[#991b1b]"
                : "btn btn--primary"
            }
            id="confirm-ok-btn"
            onClick={() => {
              void handleConfirm();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
