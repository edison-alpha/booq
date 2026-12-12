"use client";

import { type Analytics } from "@/lib/api/types";
import { SectionHead } from "@/components/layout/section-head";
import { Card } from "@/components/card/card";
import { ProgressBar } from "@/components/progress/progress-bar";
import { StatusPill } from "@/components/status-badge/status-pill";
import { COLORS } from "@/modules/Analytics/utils/constant";
import { compact } from "@/modules/Analytics/utils/helpers";
import { TopTable } from "@/modules/Analytics/shared/top-table";
import { Bars } from "@/modules/Analytics/shared/bars";

export function Content({ a }: { a: Analytics }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {a.series.map((s, i) => (
          <Card key={s.name}>
            <div className="flex items-center gap-2">
              <i
                className="size-2.5 rounded-full"
                style={{ background: COLORS[i % COLORS.length] }}
              />
              <b className="flex-1">{s.name}</b>
              <StatusPill>{s.shorts} short</StatusPill>
            </div>
            <b className="text-[26px] font-semibold">{compact(s.views)}</b>
            <span className="text-xs text-t3">views from published shorts</span>
            <ProgressBar value={Math.min(1, s.views / 700_000)} />
          </Card>
        ))}
      </div>
      <Card flush>
        <div className="p-4 pb-0">
          <SectionHead
            title="All published shorts"
            subtitle="Click a title to open"
          />
        </div>
        <TopTable a={a} />
      </Card>
      <Card>
        <SectionHead title="Hook length vs 3-second hold" />
        <Bars
          data={a.hookHold.map((h) => ({ label: h.label, value: h.pct }))}
          label="Shorter hooks hold more viewers"
        />
        <span className="text-[13px] text-t2">
          Hooks under 3 seconds hold 71% of viewers. Claude keeps new hooks under 12 words.
        </span>
      </Card>
    </>
  );
}
