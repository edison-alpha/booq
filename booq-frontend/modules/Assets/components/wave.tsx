"use client";

import { useMemo } from "react";

export function Wave({ n, color, seed, h }: { n: number; color: string; seed: number; h: number }) {
  const bars = useMemo(
    () =>
      Array.from(
        { length: n },
        (_, i) =>
          0.25 + 0.75 * Math.abs(Math.sin((i + 1) * seed * 1.7) * Math.cos(i * 0.37 + seed)),
      ),
    [n, seed],
  );
  return (
    <span
      className="flex w-full items-center gap-px"
      style={{ height: h }}
      aria-hidden
    >
      {bars.map((b, i) => (
        <i
          key={i}
          className="flex-1 rounded-full"
          style={{ height: `${b * 100}%`, background: color }}
        />
      ))}
    </span>
  );
}
