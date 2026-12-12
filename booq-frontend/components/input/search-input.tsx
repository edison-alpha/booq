"use client";

import { type InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/icon/icon";

/** Pill search box with a leading icon. `label` is the accessible name. */
export function SearchInput({
  label,
  className,
  inputClassName,
  ...rest
}: { label: string; className?: string; inputClassName?: string } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "className"
>) {
  return (
    <label className={cn("relative flex items-center", className)}>
      <span className="sr-only">{label}</span>
      <Icon
        name="search"
        size={16}
        className="pointer-events-none absolute left-3.5 text-t3"
      />
      <input
        type="search"
        autoComplete="off"
        className={cn(
          "h-10 w-full rounded-full bg-s2 pl-10 pr-4 text-sm outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2 [&::-webkit-search-cancel-button]:appearance-none",
          inputClassName,
        )}
        {...rest}
      />
    </label>
  );
}
