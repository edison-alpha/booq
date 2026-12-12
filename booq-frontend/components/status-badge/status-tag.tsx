import { type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { StatusGlyph, textOf } from "@/components/status-badge/status-glyph";

export const lum = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 0;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Same ClickUp-style tag as StatusPill, for stages and roles that carry their own hex colour. */
export function StatusTag({
  color,
  children,
  className,
}: {
  color: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      style={{
        background: color,
        color: lum(color) > 0.45 ? "#0b0b0b" : "#fff",
        ["--glyph-ink" as string]: color,
      }}
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold uppercase tracking-[0.04em]",
        className,
      )}
    >
      <StatusGlyph label={textOf(children)} />
      {children}
    </span>
  );
}
