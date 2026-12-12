import type { Job } from "@/lib/api/types";
import { StatCard } from "@/components/card/stat-card";
import { jobStats } from "@/modules/Jobs/utils/helpers";

export function JobsStats({ jobs }: { jobs: Job[] }) {
  const { running, revisions, successRate } = jobStats(jobs);
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      <StatCard
        icon="jobs"
        label="Running now"
        value={String(running)}
        delta={running ? `+${running}` : undefined}
      />
      <StatCard
        icon="clock"
        label="Avg. time to publish"
        value="18m 40s"
        delta="-3m"
      />
      <StatCard
        icon="refresh"
        label="Revisions this week"
        value={String(revisions)}
        delta={revisions ? `+${revisions}` : undefined}
        down
      />
      <StatCard
        icon="check"
        label="Success rate"
        value={`${successRate.toFixed(1)}%`}
      />
    </div>
  );
}
