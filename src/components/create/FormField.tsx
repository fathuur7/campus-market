"use client";

import type { ReactNode } from "react";

interface FormFieldProps {
  id: string;
  label: string;
  helpId: string;
  hint: ReactNode;
  error?: string;
  children: ReactNode;
}

export function FormField({
  id,
  label,
  helpId,
  hint,
  error,
  children,
}: FormFieldProps) {
  return (
    <div className="mkt-field">
      <label className="mkt-label" htmlFor={id}>
        {label}
      </label>
      {children}
      <p
        id={helpId}
        className={error ? "mkt-helper mkt-helper--error" : "mkt-helper"}
        role={error ? "alert" : undefined}
      >
        {error ?? hint}
      </p>
    </div>
  );
}
