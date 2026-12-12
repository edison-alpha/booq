"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ShortDetail } from "@/lib/api/types";
import { SectionHead } from "@/components/layout/section-head";
import { Card } from "@/components/card/card";

export function PublishedStats({ s }: { s: ShortDetail }) {
  const curve = [0, 0.3, 0.55, 0.72, 0.84, 0.93, 1].map((x, i) => ({
    day: `H${i + 1}`,
    views: Math.round(x * (s.views ?? 0)),
  }));
  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <span className="text-xs text-t3">Views</span>
          <b className="text-2xl">
            {Intl.NumberFormat("en-US", { notation: "compact" }).format(s.views ?? 0)}
          </b>
        </Card>
        <Card>
          <span className="text-xs text-t3">Engagement</span>
          <b className="text-2xl">{s.engagement}%</b>
        </Card>
        <Card>
          <span className="text-xs text-t3">Komentar</span>
          <b className="text-2xl">{s.commentCount}</b>
        </Card>
      </div>
      <Card>
        <SectionHead title="Views, first 7 days" />
        <div
          className="h-44"
          role="img"
          aria-label={`Views rose from 0 to ${s.views} in 7 days`}
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <AreaChart
              data={curve}
              margin={{ left: 0, right: 8, top: 8 }}
            >
              <defs>
                <linearGradient
                  id="views-fill"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="#0052FF"
                    stopOpacity={0.4}
                  />
                  <stop
                    offset="100%"
                    stopColor="#0052FF"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="rgb(128 128 128 / 0.15)"
              />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                fontSize={12}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                fontSize={12}
                width={44}
                tickFormatter={(v: number) =>
                  Intl.NumberFormat("en-US", { notation: "compact" }).format(v)
                }
              />
              <Tooltip contentStyle={{ background: "var(--s3)", border: 0, borderRadius: 12 }} />
              <Area
                dataKey="views"
                stroke="#0052FF"
                strokeWidth={2}
                fill="url(#views-fill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </>
  );
}
