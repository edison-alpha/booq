"use client";

import { type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Field, FieldProps } from "@/components/label/field";
import { TextArea, TextInput } from "@/components/input/text-input";

export type WithField = Omit<FieldProps, "children" | "htmlFor"> & { id: string };

/** Label + text input in one tag: `<InputField label="Name" id="n" value={v} onChange={...} />`. */
export function InputField({
  label,
  id,
  hint,
  error,
  className,
  ...input
}: WithField & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      className={className}
    >
      <TextInput
        id={id}
        {...input}
      />
    </Field>
  );
}

export function TextAreaField({
  label,
  id,
  hint,
  error,
  className,
  ...input
}: WithField & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      className={className}
    >
      <TextArea
        id={id}
        {...input}
      />
    </Field>
  );
}
