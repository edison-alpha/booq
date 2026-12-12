import type { Tone } from "@/components/@types/type";
import { toneStyle } from "@/components/utils/tone";

export function ProgressBar({
  value,
  tone = "blue",
  color,
  height = 6,
}: {
  value: number;
  tone?: Tone;
  color?: string;
  height?: number;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className="w-full shrink-0 overflow-hidden rounded-full bg-s3"
      style={{ height }}
    >
      <i
        style={{ width: `${pct}%`, ...(color ? { ["--c" as string]: color } : toneStyle(tone)) }}
        className="block h-full rounded-full bg-(--c) transition-[width] duration-500"
      />
    </div>
  );
}
