import { type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Tone } from "@/components/@types/type";
import { toneStyle } from "@/components/utils/tone";

export function Chip({
  tone = "gray",
  color,
  className,
  children,
}: {
  tone?: Tone;
  color?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      style={color ? { ["--c" as string]: color } : toneStyle(tone)}
      className={cn(
        "inline-flex h-[22px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[7px] px-2 text-xs font-medium",
        "bg-[color-mix(in_srgb,var(--c)_16%,transparent)] text-[color-mix(in_srgb,var(--c)_70%,var(--t1))]",
        className,
      )}
    >
      {children}
    </span>
  );
}
