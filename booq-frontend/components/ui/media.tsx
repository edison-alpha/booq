"use client";

import { cn } from "@/lib/cn";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "./icon";

const hue = (seed: string) => {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
};

/** 11x11 dot grid: ring dots chase by angle, core dots breathe by radius. Same loader as the design file. */
export function Generating({ label, small, className }: { label?: string; small?: boolean; className?: string }) {
  const dots = useMemo(() => {
    const out: { k: string; cls: string; d: string }[] = [];
    for (let y = 0; y < 11; y++)
      for (let x = 0; x < 11; x++) {
        const dx = x - 5, dy = y - 5, r = Math.hypot(dx, dy);
        if (r > 5.2) { out.push({ k: `${x}-${y}`, cls: "o", d: "0s" }); continue; }
        const a = (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI);
        const ring = r >= 3.2;
        out.push({ k: `${x}-${y}`, cls: ring ? "r" : "c", d: `${(ring ? -a * 1.6 : -(r / 5) * 1.6).toFixed(2)}s` });
      }
    return out;
  }, []);
  const [sec, setSec] = useState(0);
  useEffect(() => {
    if (small) return;
    const t0 = Date.now();
    const i = setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(i);
  }, [small]);
  return (
    <span role="status" aria-label={label ?? "Generating"} className={cn("relative flex h-full w-full flex-col items-center justify-center text-t2", className)}>
      <span className="gdots" style={{ "--gs": small ? "70%" : "88px", "--gg": small ? "1px" : "5px" } as React.CSSProperties}>
        {dots.map((d) => (
          <i key={d.k} className={d.cls} style={{ "--d": d.d } as React.CSSProperties} />
        ))}
      </span>
      {!small && (
        <span className="absolute inset-x-3 bottom-3 flex items-center justify-between text-[12px] font-medium text-t1">
          <span>{label ?? "Generating"}</span>
          <span className="font-mono text-t2">{sec} s</span>
        </span>
      )}
    </span>
  );
}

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
      className={cn("relative grid shrink-0 place-items-center overflow-hidden text-white", className)}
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
        <Generating small={compact} label={generating} />
      ) : empty ? (
        <span className="flex flex-col items-center gap-1 text-t3">
          <Icon name="film" size={compact ? 14 : 24} />
          {!compact && <span className="text-xs">No video yet</span>}
        </span>
      ) : (
        play && (
          <span className="grid size-9 place-items-center rounded-full bg-black/45 backdrop-blur">
            <Icon name="play" size={16} />
          </span>
        )
      )}
      {duration && (
        <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[11px]">{duration}</span>
      )}
    </div>
  );
}
