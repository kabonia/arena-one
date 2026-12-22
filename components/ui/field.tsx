import { CircleAlert } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export const controlClass =
  "block w-full min-h-12 border border-field bg-card px-3.5 py-2.5 text-[1.0625rem] text-fg placeholder:text-muted aria-invalid:border-error aria-invalid:border-2 disabled:bg-disabled disabled:text-disabled-fg";

type FieldProps = { id: string; label: string; hint?: ReactNode; error?: string; optional?: boolean; children: ReactNode; className?: string };

export function Field({ id, label, hint, error, optional, children, className }: FieldProps) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <label htmlFor={id} className="block font-semibold leading-snug">
        {label}{optional && <span className="font-normal text-muted"> (необязательно)</span>}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="text-[0.9375rem] leading-snug text-muted">{hint}</p>}
      <FieldError id={id} error={error} />
    </div>
  );
}

export const FieldError = ({ id, error }: { id: string; error?: string }) =>
  error ? (
    <p id={`${id}-error`} className="flex items-start gap-1.5 text-[0.9375rem] font-semibold leading-snug text-error">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{error}
    </p>
  ) : null;

export const describe = (id: string, error?: string, hint?: unknown) =>
  ({ id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined }) as const;

type InputProps = ComponentProps<"input"> & Omit<FieldProps, "children" | "id"> & { id: string };

export function InputField({ id, label, hint, error, optional, className, ...props }: InputProps) {
  return (
    <Field {...{ id, label, hint, error, optional, className }}>
      <input {...props} {...describe(id, error, hint)} className={controlClass} />
    </Field>
  );
}

type SelectProps = ComponentProps<"select"> & Omit<FieldProps, "children" | "id"> & { id: string; options: { value: string; label: string }[]; placeholder?: string };

export function SelectField({ id, label, hint, error, optional, className, options, placeholder, ...props }: SelectProps) {
  return (
    <Field {...{ id, label, hint, error, optional, className }}>
      <select {...props} {...describe(id, error, hint)} className={controlClass}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

type AreaProps = ComponentProps<"textarea"> & Omit<FieldProps, "children" | "id"> & { id: string };

export function TextareaField({ id, label, hint, error, optional, className, rows = 4, ...props }: AreaProps) {
  return (
    <Field {...{ id, label, hint, error, optional, className }}>
      <textarea rows={rows} {...props} {...describe(id, error, hint)} className={controlClass} />
    </Field>
  );
}

type CheckProps = ComponentProps<"input"> & { id: string; label: ReactNode; error?: string };

export function CheckField({ id, label, error, ...props }: CheckProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="flex min-h-11 items-start gap-3 py-2 leading-snug">
        <input type="checkbox" {...props} {...describe(id, error)} className="mt-0.5 size-6 shrink-0 accent-blue" />
        <span>{label}</span>
      </label>
      <FieldError id={id} error={error} />
    </div>
  );
}

export function ErrorSummary({ fields, message }: { fields?: Record<string, string>; message?: string }) {
  const list = Object.entries(fields ?? {});
  if (!message && !list.length) return null;
  return (
    <div role="alert" tabIndex={-1} data-error-summary className="border-l-4 border-error bg-error-wash p-4 text-error">
      <p className="flex items-center gap-2 font-bold"><CircleAlert className="size-5 shrink-0" aria-hidden />{message ?? "Проверьте поля"}</p>
      {list.length > 0 && <ul className="mt-2 list-disc pl-7">{list.map(([k, v]) => <li key={k}>{v}</li>)}</ul>}
    </div>
  );
}
