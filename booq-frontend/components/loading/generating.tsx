"use client";

import { cn } from "@/lib/cn";
import { useEffect, useMemo, useState } from "react";

/** 11x11 dot grid: ring dots chase by angle, core dots breathe by radius. Same loader as the design file. */
export function Generating({
  label,
  small,
  className,
}: {
  label?: string;
  small?: boolean;
  className?: string;
}) {
  const dots = useMemo(() => {
    const out: { k: string; cls: string; d: string }[] = [];
    for (let y = 0; y < 11; y++)
      for (let x = 0; x < 11; x++) {
        const dx = x - 5,
          dy = y - 5,
          r = Math.hypot(dx, dy);
        if (r > 5.2) {
          out.push({ k: `${x}-${y}`, cls: "o", d: "0s" });
          continue;
        }
        const a = (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI);
        const ring = r >= 3.2;
        out.push({
          k: `${x}-${y}`,
          cls: ring ? "r" : "c",
          d: `${(ring ? -a * 1.6 : -(r / 5) * 1.6).toFixed(2)}s`,
        });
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
    <span
      role="status"
      aria-label={label ?? "Generating"}
      className={cn(
        "relative flex h-full w-full flex-col items-center justify-center text-t2",
        className,
      )}
    >
      <span
        className="gdots"
        style={
          { "--gs": small ? "70%" : "88px", "--gg": small ? "1px" : "5px" } as React.CSSProperties
        }
      >
        {dots.map((d) => (
          <i
            key={d.k}
            className={d.cls}
            style={{ "--d": d.d } as React.CSSProperties}
          />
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
