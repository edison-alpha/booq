"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "@/components/icon/icon";
import { cn } from "@/lib/cn";

export type PickOption = {
  id: string;
  label: ReactNode;
  leading?: ReactNode;
  hint?: ReactNode;
  search?: string;
};

type Props = {
  options: PickOption[];
  selected: string[];
  onPick: (id: string) => void;
  searchable?: boolean;
  placeholder?: string;
  header?: ReactNode;
};

/** Selectable list with check marks and optional type-to-filter. Single or multi depends on the caller. */
export function OptionList({
  options,
  selected,
  onPick,
  searchable,
  placeholder = "Search...",
  header,
}: Props) {
  const [q, setQ] = useState("");
  const shown = q
    ? options.filter((o) =>
        (o.search ?? (typeof o.label === "string" ? o.label : ""))
          .toLowerCase()
          .includes(q.toLowerCase()),
      )
    : options;
  return (
    <div
      role="listbox"
      className="flex flex-col"
    >
      {header && <div className="mh">{header}</div>}
      {searchable && (
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="mx-1 mb-1 h-9 rounded-xl bg-s2 px-3 text-[13px] outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2"
        />
      )}
      {shown.map((o) => {
        const on = selected.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            role="option"
            aria-selected={on}
            onClick={() => onPick(o.id)}
            className={cn("mi", on && "bg-s2")}
          >
            {o.leading}
            <span className="min-w-0 flex-1 truncate">{o.label}</span>
            {o.hint && <span className="r">{o.hint}</span>}
            {on && (
              <Icon
                name="check"
                size={14}
                className="text-blue2"
              />
            )}
          </button>
        );
      })}
      {!shown.length && <span className="px-3 py-2 text-[13px] text-t3">No results</span>}
    </div>
  );
}
