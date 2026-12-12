"use client";

export function FieldError({ errors }: { errors: unknown[] }) {
  const msg = errors
    .map((e) => (typeof e === "string" ? e : (e as { message?: string } | undefined)?.message))
    .find(Boolean);
  return msg ? (
    <span
      role="alert"
      className="text-[13px] text-red"
    >
      {msg}
    </span>
  ) : null;
}
