import { type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Tone } from "@/components/@types/type";
import { StatusGlyph, textOf } from "@/components/status-badge/status-glyph";

// ClickUp-style status tag: small, uppercase, solid fill. Light fills get dark text to stay readable.
export const PILL: Record<Tone, string> = {
  gray: "bg-[#6b7280] text-white",
  blue: "bg-blue text-white",
  green: "bg-green text-[#04140a]",
  amber: "bg-amber text-[#1c1200]",
  red: "bg-red text-white",
  cyan: "bg-cyan text-[#021a21]",
  violet: "bg-violet text-white",
  pink: "bg-pink text-white",
};

export const PILL_BG: Record<Tone, string> = {
  gray: "#6b7280",
  blue: "var(--color-blue)",
  green: "var(--color-green)",
  amber: "var(--color-amber)",
  red: "var(--color-red)",
  cyan: "var(--color-cyan)",
  violet: "var(--color-violet)",
  pink: "var(--color-pink)",
};

export function StatusPill({
  tone = "gray",
  children,
  compact,
}: {
  tone?: Tone;
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <span
      style={{ ["--glyph-ink" as string]: PILL_BG[tone] }}
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full font-bold uppercase",
        compact
          ? "h-5 gap-1 px-2 text-[10px] tracking-[0.02em]"
          : "h-6 gap-1.5 px-2.5 text-[11px] tracking-[0.04em]",
        PILL[tone],
      )}
    >
      <StatusGlyph
        label={textOf(children)}
        size={compact ? 10 : 12}
      />
      {children}
    </span>
  );
}
