"use client";

import Link from "next/link";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { type Analytics } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { SectionHead } from "@/components/layout/section-head";
import { Card } from "@/components/card/card";
import { COLORS, GRID, TOOLTIP } from "@/modules/Analytics/utils/constant";
import { Chart } from "@/modules/Analytics/shared/chart";
import { compact } from "@/modules/Analytics/utils/helpers";
import { Funnel } from "@/modules/Analytics/components/funnel";
import { Heat } from "@/modules/Analytics/shared/heat";
import { TopTable } from "@/modules/Analytics/shared/top-table";

export function Overview({ a }: { a: Analytics }) {
  const pct = a.goal.target > 0 ? a.goal.current / a.goal.target : 0;
  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <SectionHead
            title="Views per workspace"
            subtitle="In thousands, all platforms"
          />
          <div className="flex gap-4 text-xs text-t2">
            {[
              ["Bia Studio", COLORS[0]],
              ["Bay Kitchen", COLORS[1]],
              ["Pet Lab", COLORS[2]],
            ].map(([n, c]) => (
              <span
                key={n}
                className="flex items-center gap-1.5"
              >
                <i
                  className="size-2 rounded-full"
                  style={{ background: c }}
                />
                {n}
              </span>
            ))}
          </div>
          <Chart label="Views per workspace over the period, Bia Studio is highest and still rising">
            <AreaChart data={a.viewsSeries}>
              <defs>
                {["Bia", "Bay", "Lab"].map((k, i) => (
                  <linearGradient
                    key={k}
                    id={`g-${k}`}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor={COLORS[i]}
                      stopOpacity={0.35}
                    />
                    <stop
                      offset="100%"
                      stopColor={COLORS[i]}
                      stopOpacity={0}
                    />
                  </linearGradient>
                ))}
              </defs>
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
                width={40}
                tickFormatter={(v: number) => `${v}K`}
              />
              <Tooltip {...TOOLTIP} />
              {["Bia", "Bay", "Lab"].map((k, i) => (
                <Area
                  key={k}
                  dataKey={k}
                  stroke={COLORS[i]}
                  strokeWidth={2}
                  fill={`url(#g-${k})`}
                />
              ))}
            </AreaChart>
          </Chart>
        </Card>
        <Card>
          <SectionHead
            title="Monthly goal"
            subtitle={`${compact(a.goal.target)} views this month`}
          />
          <div
            className="relative mx-auto h-44 w-full max-w-60"
            role="img"
            aria-label={`${Math.round(pct * 100)} percent of the goal reached`}
          >
            <ResponsiveContainer>
              <RadialBarChart
                innerRadius="75%"
                outerRadius="100%"
                data={[{ v: pct * 100, fill: COLORS[0] }]}
                startAngle={210}
                endAngle={-30}
              >
                <RadialBar
                  dataKey="v"
                  cornerRadius={10}
                  background={{ fill: "rgb(128 128 128 / 0.2)" }}
                  max={100}
                />
              </RadialBarChart>
            </ResponsiveContainer>
            <b className="absolute inset-0 grid place-items-center text-3xl">
              {Math.round(pct * 100)}%
            </b>
          </div>
          <div className="flex justify-between text-[13px]">
            <span className="text-t3">{compact(a.goal.current)} reached</span>
            <span>{a.goal.target > 0 ? `${a.goal.daysLeft} days left` : ""}</span>
          </div>
          <span className="text-[13px] text-t2">
            {a.goal.target > 0 ? "Progress against this month's view goal." : "No monthly goal is set yet."}
          </span>
          <Link href="/">
            <Button
              size="sm"
              icon="bot"
            >
              Ask the agent for a plan
            </Button>
          </Link>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionHead
            title="Audience funnel"
            subtitle="From first view to follower"
          />
          <Funnel steps={a.funnel} />
        </Card>
        <Card>
          <SectionHead
            title="Retention"
            subtitle="Average across all shorts. A drop at second 3 points to the hook."
          />
          <Chart
            label="Retention drops sharply at second three, then levels off"
            height={180}
          >
            <LineChart data={a.retention}>
              <CartesianGrid
                vertical={false}
                stroke={GRID}
              />
              <XAxis
                dataKey="second"
                tickLine={false}
                axisLine={false}
                fontSize={12}
                tickFormatter={(v: number) => `${v}s`}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                fontSize={12}
                width={36}
                tickFormatter={(v: number) => `${v}%`}
                domain={[0, 100]}
              />
              <Tooltip
                {...TOOLTIP}
                formatter={(v) => [`${v}%`, "Masih menonton"]}
                labelFormatter={(l) => `Detik ${l}`}
              />
              <Line
                dataKey="pct"
                stroke={COLORS[0]}
                strokeWidth={2.5}
                dot={false}
              />
            </LineChart>
          </Chart>
        </Card>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <SectionHead
            title="Best posting hours"
            subtitle="Views per hour, WIB"
          />
          <Heat data={a.heatmap} />
        </Card>
        <Card flush>
          <div className="p-4 pb-0">
            <SectionHead
              title="Top shorts"
              subtitle="This month"
            />
          </div>
          <TopTable
            a={a}
            limit={6}
          />
        </Card>
      </div>
    </>
  );
}
