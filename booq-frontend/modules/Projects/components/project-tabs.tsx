import type { ReactNode } from "react";
import { Icon } from "@/components/icon/icon";
import type { IconName } from "@/lib/icons";
import { cn } from "@/lib/cn";

export type ProjectTab<T extends string> = {
  value: T;
  label: string;
  icon: IconName;
  count?: number;
};

/** Underlined tabs with an icon each, the way the gr8r project header does it. */
export function ProjectTabs<T extends string>({
  tabs,
  value,
  onChange,
  trailing,
}: {
  tabs: readonly ProjectTab<T>[];
  value: T;
  onChange: (v: T) => void;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-white/10">
      <div
        role="tablist"
        aria-label="Project views"
        className="flex min-w-0 max-w-full gap-1 overflow-x-auto"
      >
        {tabs.map((t) => {
          const on = t.value === value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChange(t.value)}
              className={cn(
                "relative inline-flex h-11 items-center gap-2 whitespace-nowrap px-3 text-[13.5px] font-medium outline-none transition-colors focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-blue2",
                on ? "text-t1" : "text-t2 hover:text-t1",
              )}
            >
              <Icon
                name={t.icon}
                size={16}
              />
              {t.label}
              {t.count !== undefined && <span className="text-xs text-t3">{t.count}</span>}
              {on && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-blue"
                />
              )}
            </button>
          );
        })}
      </div>
      <span className="flex-1" />
      {trailing}
    </div>
  );
}
