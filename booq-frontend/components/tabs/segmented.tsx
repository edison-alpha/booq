"use client";

import { LayoutGroup, motion } from "motion/react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const group = useId();
  return (
    <LayoutGroup id={group}>
      <div
        role="tablist"
        aria-label={label}
        className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-s2 p-[3px]"
      >
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              role="tab"
              aria-selected={on}
              onClick={() => onChange(o.value)}
              className={cn(
                "relative inline-flex h-[30px] items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-colors",
                on ? "text-t1" : "text-t2 hover:text-t1",
              )}
            >
              {on && (
                <motion.span
                  layoutId="seg"
                  className="absolute inset-0 rounded-full bg-s4"
                  transition={{ type: "spring", stiffness: 500, damping: 38 }}
                />
              )}
              <span className="relative inline-flex items-center gap-1.5">{o.label}</span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
