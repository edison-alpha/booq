"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Props = {
  data: Record<string, number>[];
  xKey: string;
  yKey: string;
  /** Text read by screen readers in place of the chart. */
  label: string;
  formatY?: (value: number) => string;
  color?: string;
  className?: string;
};

/** Single-series area chart with the app's grid, axis and tooltip styling. */
export function AreaTrend({
  data,
  xKey,
  yKey,
  label,
  formatY,
  color = "#0052FF",
  className = "h-48",
}: Props) {
  const gradient = useId();
  return (
    <div
      className={className}
      role="img"
      aria-label={label}
    >
      <ResponsiveContainer
        width="100%"
        height="100%"
      >
        <AreaChart data={data}>
          <defs>
            <linearGradient
              id={gradient}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor={color}
                stopOpacity={0.4}
              />
              <stop
                offset="100%"
                stopColor={color}
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="rgb(128 128 128 / 0.15)"
          />
          <XAxis
            dataKey={xKey}
            tickLine={false}
            axisLine={false}
            fontSize={12}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            fontSize={12}
            width={44}
            domain={["dataMin", "dataMax"]}
            tickFormatter={formatY}
          />
          <Tooltip contentStyle={{ background: "var(--s3)", border: 0, borderRadius: 12 }} />
          <Area
            dataKey={yKey}
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradient})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
