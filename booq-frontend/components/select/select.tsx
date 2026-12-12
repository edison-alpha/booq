"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/icon/icon";

export type Option<T extends string = string> = { value: T; label?: ReactNode; right?: ReactNode };

export type Props<T extends string> = {
  value: T;
  onChange: (v: T) => void;
  options: readonly (T | Option<T>)[];
  /** Accessible name; also shown as a muted prefix when `prefix` is set. */
  label: string;
  prefix?: boolean;
  /** pill = filter chip, field = form input, ghost = inline in a row */
  variant?: "pill" | "field" | "ghost";
  id?: string;
  className?: string;
  align?: "start" | "end";
  placeholder?: string;
};

export const norm = <T extends string>(o: T | Option<T>): Option<T> =>
  typeof o === "string" ? { value: o } : o;

export const trigger = {
  pill: "h-9 gap-2 rounded-full bg-s2 px-3.5 text-[13px] font-medium hover:bg-s3",
  field: "h-11 w-full gap-2.5 rounded-xl bg-s2 px-3.5 text-sm",
  ghost: "h-8 gap-1.5 rounded-full px-2.5 text-[13px] text-t2 hover:bg-s3 hover:text-t1",
};

/** One dropdown for the whole app: replaces native selects so every menu shares the same panel and rows. */
export function Select<T extends string>({
  value,
  onChange,
  options,
  label,
  prefix,
  variant = "pill",
  id,
  className,
  align = "start",
  placeholder,
}: Props<T>) {
  const opts = options.map(norm);
  const cur = opts.find((o) => o.value === value);
  return (
    <Dropdown.Root>
      <Dropdown.Trigger
        id={id}
        aria-label={id ? undefined : label}
        className={cn(
          "inline-flex shrink-0 items-center whitespace-nowrap text-left outline-none focus-visible:ring-2 focus-visible:ring-blue2 data-[state=open]:ring-1 data-[state=open]:ring-blue2",
          trigger[variant],
          className,
        )}
      >
        {prefix && <span className="text-t3">{label}</span>}
        <span className={cn("min-w-0 flex-1 truncate", !cur && "text-t3")}>
          {cur ? (cur.label ?? cur.value) : (placeholder ?? "Select")}
        </span>
        <Icon
          name="chevronDown"
          size={14}
          className="shrink-0 text-t3"
        />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content
          align={align}
          sideOffset={6}
          collisionPadding={8}
          className="dd z-[170] min-w-(--radix-dropdown-menu-trigger-width)"
        >
          {opts.map((o) => (
            <Dropdown.Item
              key={o.value}
              onSelect={() => onChange(o.value)}
              className="mi"
            >
              <span className="min-w-0 flex-1 truncate">{o.label ?? o.value}</span>
              {o.right && <span className="r">{o.right}</span>}
              {o.value === value && (
                <Icon
                  name="check"
                  size={14}
                  className="shrink-0 text-blue2"
                />
              )}
            </Dropdown.Item>
          ))}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}
