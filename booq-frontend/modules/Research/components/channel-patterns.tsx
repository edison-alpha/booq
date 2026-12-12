import type { ChannelReport } from "@/lib/api/types";
import { Card } from "@/components/card/card";
import { SectionHead } from "@/components/layout/section-head";
import { ProgressBar } from "@/components/progress/progress-bar";

export function ChannelPatterns({ patterns }: { patterns: ChannelReport["patterns"] }) {
  return (
    <Card>
      <SectionHead title="Patterns we see" />
      {patterns.map((p) => (
        <div
          key={p.label}
          className="flex flex-col gap-1.5"
        >
          <div className="flex text-[13px]">
            <span className="flex-1">{p.label}</span>
            <b>{p.pct}%</b>
          </div>
          <ProgressBar value={p.pct / 100} />
        </div>
      ))}
    </Card>
  );
}
