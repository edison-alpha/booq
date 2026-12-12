"use client";

import { useEffect, useState } from "react";
import { Infinity } from "@/modules/Agent/shared/infinity";

export function Thinking({ t0 }: { t0: number }) {
  const [s, setS] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setS(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(i);
  }, [t0]);
  return (
    <div
      className="flex h-6 items-center gap-2 text-sm font-medium"
      role="status"
    >
      <Infinity moving />
      <span className="thkt">Thinking</span>
      <span className="font-mono text-xs text-t3 tabular-nums">{s} s</span>
    </div>
  );
}
