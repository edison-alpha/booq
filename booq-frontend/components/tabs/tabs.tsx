import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: readonly { value: T; label: ReactNode; count?: number | string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-s1 p-1"
    >
      {items.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium",
            value === t.value ? "bg-s4 text-t1" : "text-t2 hover:text-t1",
          )}
        >
          {t.label}
          {t.count !== undefined && t.count !== "" && <span className="text-t3">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
