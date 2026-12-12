"use client";

import { type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type FieldProps = {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
};

export function Field({ label, htmlFor, hint, error, children, className }: FieldProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="text-xs font-medium text-t3"
      >
        {label}
      </label>
      {children}
      {error ? (
        <span
          role="alert"
          className="text-xs text-red"
        >
          {error}
        </span>
      ) : (
        hint && <span className="text-xs text-t3">{hint}</span>
      )}
    </div>
  );
}

/** Row used in settings-like lists: label and hint on the left, control on the right. */
export function FormRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 text-[13px]">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-t2">{label}</span>
        {hint && <span className="text-xs text-t3">{hint}</span>}
      </span>
      {children}
    </div>
  );
}
