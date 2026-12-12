"use client";

import { type ReactNode } from "react";

export function Labeled({
  label,
  id,
  children,
}: {
  label: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-[13px] text-t2"
      >
        {label}
      </label>
      {children}
    </div>
  );
}
