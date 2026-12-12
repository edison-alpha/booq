"use client";

import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from "recharts";
import { Chart } from "@/modules/Analytics/shared/chart";
import { GRID, TOOLTIP } from "@/modules/Analytics/utils/constant";

export function Bars({
  data,
  label,
  color = "#0052FF",
  unit = "%",
}: {
  data: { label: string; value: number }[];
  label: string;
  color?: string;
  unit?: string;
}) {
  return (
    <Chart
      label={label}
      height={200}
    >
      <BarChart data={data}>
        <CartesianGrid
          vertical={false}
          stroke={GRID}
        />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          fontSize={12}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          fontSize={12}
          width={36}
          tickFormatter={(v: number) => `${v}${unit}`}
        />
        <Tooltip
          {...TOOLTIP}
          cursor={{ fill: "rgb(128 128 128 / 0.1)" }}
        />
        <Bar
          dataKey="value"
          radius={[6, 6, 0, 0]}
        >
          {data.map((_, i) => (
            <Cell
              key={i}
              fill={color}
            />
          ))}
        </Bar>
      </BarChart>
    </Chart>
  );
}
