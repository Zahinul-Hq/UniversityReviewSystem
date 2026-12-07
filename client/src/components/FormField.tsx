import type {
  InputHTMLAttributes,
  ReactNode,
  Ref,
  SelectHTMLAttributes,
} from "react";

type FormFieldProps = {
  id: string;
  label: string;
  error?: string;
  help?: string;
  extra?: ReactNode;
  extraDescribedBy?: string;
  inputRef?: Ref<HTMLInputElement>;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "id">;

export function FormField({
  id,
  label,
  error,
  help,
  extra,
  extraDescribedBy,
  inputRef,
  ...inputProps
}: FormFieldProps) {
  const helpId = help ? `${id}-help` : undefined;
  const errorId = `${id}-error`;
  const describedBy = [helpId, extraDescribedBy, errorId]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="field flex flex-col gap-2">
      <label className="text-[14px] font-medium text-ink" htmlFor={id}>
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy}
        {...inputProps}
      />
      {help ? (
        <p className="field__help text-[14px] leading-[1.45] text-muted" id={helpId}>
          {help}
        </p>
      ) : null}
      {extra}
      <p className="field__error text-[14px] leading-[1.4]" id={errorId} hidden={!error}>
        {error ?? ""}
      </p>
    </div>
  );
}

type SelectFieldProps = {
  id: string;
  label: string;
  error?: string;
  help?: string;
  selectRef?: Ref<HTMLSelectElement>;
  children: ReactNode;
} & Omit<SelectHTMLAttributes<HTMLSelectElement>, "id">;

export function SelectField({
  id,
  label,
  error,
  help,
  selectRef,
  children,
  ...selectProps
}: SelectFieldProps) {
  const helpId = help ? `${id}-note` : undefined;
  const errorId = `${id}-error`;
  const describedBy = [helpId, errorId].filter(Boolean).join(" ");

  return (
    <div className="field flex flex-col gap-2">
      <label className="text-[14px] font-medium text-ink" htmlFor={id}>
        {label}
      </label>
      <select
        ref={selectRef}
        id={id}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={describedBy}
        {...selectProps}
      >
        {children}
      </select>
      {help ? (
        <p className="field__help text-[14px] leading-[1.45] text-muted" id={helpId}>
          {help}
        </p>
      ) : null}
      <p className="field__error text-[14px] leading-[1.4]" id={errorId} hidden={!error}>
        {error ?? ""}
      </p>
    </div>
  );
}

export type StatusState = "" | "error" | "success";

export function FormStatus({
  id,
  message,
  state = "",
}: {
  id?: string;
  message: string;
  state?: StatusState;
}) {
  return (
    <p
      className="form__status uniopinion-status text-[14px] leading-[1.45]"
      id={id}
      role="status"
      aria-live="polite"
      data-state={state || undefined}
    >
      {message}
    </p>
  );
}

export function ArrowIcon() {
  return (
    <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
      <path className="m-arrow__stem" d="M1 6h8" />
      <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
    </svg>
  );
}
