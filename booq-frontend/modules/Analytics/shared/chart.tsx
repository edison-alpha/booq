"use client";

import { ResponsiveContainer } from "recharts";

export function Chart({
  label,
  height = 220,
  children,
}: {
  label: string;
  height?: number;
  children: React.ReactElement;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      style={{ height }}
    >
      <ResponsiveContainer
        width="100%"
        height="100%"
      >
        {children}
      </ResponsiveContainer>
    </div>
  );
}
