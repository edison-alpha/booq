"use client";

import { cn } from "@/lib/cn";
import { Icon } from "@/components/icon/icon";
import { Generating } from "@/components/loading/generating";

export const hue = (seed: string) => {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
};

/**
 * Stand-in for a video frame until a real render exists. It is a generated gradient, not a fake photo,
 * so nobody mistakes it for the finished video.
 */
export function Poster({
  seed,
  width = "100%",
  height = 110,
  radius = 12,
  play,
  duration,
  generating,
  empty,
  className,
}: {
  seed: string;
  width?: number | string;
  height?: number | string;
  radius?: number;
  play?: boolean;
  duration?: string;
  generating?: string;
  empty?: boolean;
  className?: string;
}) {
  const h = hue(seed);
  const compact = typeof width === "number" && width < 100;
  return (
    <div
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden text-white",
        className,
      )}
      style={{
        width,
        height,
        borderRadius: radius,
        background: empty
          ? "var(--s2)"
          : generating !== undefined
            ? "var(--s2)"
            : `linear-gradient(160deg, hsl(${h} 45% 28%), hsl(${(h + 50) % 360} 55% 14%))`,
      }}
    >
      {generating !== undefined ? (
        <Generating
          small={compact}
          label={generating}
        />
      ) : empty ? (
        <span className="flex flex-col items-center gap-1 text-t3">
          <Icon
            name="film"
            size={compact ? 14 : 24}
          />
          {!compact && <span className="text-xs">No video yet</span>}
        </span>
      ) : (
        play && (
          <span className="grid size-9 place-items-center rounded-full bg-black/45 backdrop-blur">
            <Icon
              name="play"
              size={16}
            />
          </span>
        )
      )}
      {duration && (
        <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[11px]">
          {duration}
        </span>
      )}
    </div>
  );
}
