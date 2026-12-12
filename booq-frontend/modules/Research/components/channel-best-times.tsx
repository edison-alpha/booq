import { Card } from "@/components/card/card";
import { SectionHead } from "@/components/layout/section-head";
import { StatusPill } from "@/components/status-badge/status-pill";

export function ChannelBestTimes({ times }: { times: string[] }) {
  return (
    <Card>
      <SectionHead title="Best posting hours" />
      <div className="flex flex-wrap gap-1.5">
        {times.map((t) => (
          <StatusPill
            key={t}
            tone="blue"
          >
            {t}
          </StatusPill>
        ))}
      </div>
    </Card>
  );
}
