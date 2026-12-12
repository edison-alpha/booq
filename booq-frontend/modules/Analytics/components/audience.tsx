"use client";

import { type Analytics } from "@/lib/api/types";
import { SectionHead } from "@/components/layout/section-head";
import { Card } from "@/components/card/card";
import { ProgressBar } from "@/components/progress/progress-bar";
import { Kpi } from "@/components/card/kpi-card";
import { Bars } from "@/modules/Analytics/shared/bars";
import { Heat } from "@/modules/Analytics/shared/heat";

export function Audience({ a }: { a: Analytics }) {
  const top = a.audience.countries[0];
  const topAge = [...a.audience.ages].sort((x, y) => y.pct - x.pct)[0];
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Kpi
          icon="globe"
          label="Top country"
          value={top?.name ?? "No data yet"}
          delta={top ? `${top.pct}%` : ""}
        />
        <Kpi
          icon="user"
          label="Largest age group"
          value={topAge?.label ?? "No data yet"}
          delta={topAge ? `${topAge.pct}%` : ""}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionHead title="Viewer locations" />
          {a.audience.countries.map((c) => (
            <div
              key={c.name}
              className="flex flex-col gap-1.5"
            >
              <div className="flex text-[13px]">
                <span className="flex-1">{c.name}</span>
                <b>{c.pct}%</b>
              </div>
              <ProgressBar value={c.pct / 100} />
            </div>
          ))}
        </Card>
        <Card>
          <SectionHead
            title="Age"
            subtitle="Reported by the platform"
          />
          <Bars
            data={a.audience.ages.map((g) => ({ label: g.label, value: g.pct }))}
            label={topAge ? `Age group ${topAge.label} is the largest` : "Age groups"}
            color="#8B5CF6"
          />
        </Card>
      </div>
      <Card>
        <SectionHead
          title="When your audience is online"
          subtitle="All accounts"
        />
        <Heat data={a.heatmap} />
      </Card>
    </>
  );
}
