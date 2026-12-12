"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Job } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { SectionHead } from "@/components/layout/section-head";
import { Card } from "@/components/card/card";
import { IconTile } from "@/components/card/icon-tile";
import { EmptyState } from "@/components/empty/empty-state";
import type { JobRunner } from "@/modules/Jobs/hooks/useJobActions";
import { TYPE } from "@/modules/Jobs/utils/constant";

function FailedCard({ job, onRun }: { job: Job; onRun: JobRunner }) {
  const router = useRouter();
  return (
    <Card className="border border-red/30">
      <div className="flex items-start gap-3">
        <IconTile
          icon="warning"
          size={36}
          className="bg-red/15 text-red"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <b>
            {job.displayId} {TYPE[job.type].label.toLowerCase()} stopped
          </b>
          <span className="text-[13px] text-t2">
            {job.errorDetail ?? "The step failed. Retry it, or open the job to see the log."}
          </span>
          <div className="mt-1.5 flex gap-2">
            <Button
              size="sm"
              variant="primary"
              icon="refresh"
              onClick={() => onRun(job, "retry")}
            >
              Fix and re-render
            </Button>
            <Button
              size="sm"
              onClick={() => router.push(`/jobs/${job.id}`)}
            >
              View log
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

function QueueCard({ jobs }: { jobs: Job[] }) {
  return (
    <Card>
      <SectionHead
        title="Queue"
        subtitle="Renders run two at a time on this plan"
      />
      <div className="flex flex-col gap-2.5">
        {jobs.map((j) => (
          <Link
            key={j.id}
            href={`/jobs/${j.id}`}
            className="flex items-center gap-2.5 rounded-lg text-[13px] outline-none hover:text-blue2 focus-visible:ring-2 focus-visible:ring-blue2"
          >
            <Icon
              name="clock"
              size={15}
              className="text-t3"
            />
            <span className="min-w-0 flex-1 truncate">{j.shortTitle ?? j.displayId}</span>
            <span className="font-mono text-xs text-t3">{j.displayId}</span>
          </Link>
        ))}
        {!jobs.length && <span className="text-[13px] text-t3">Nothing is waiting.</span>}
      </div>
    </Card>
  );
}

/** Failed jobs with a fix action, next to the render queue. */
export function JobsAlerts({ jobs, onRun }: { jobs: Job[]; onRun: JobRunner }) {
  const failed = jobs.filter((j) => j.status === "failed");
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {failed.length ? (
        failed.map((j) => (
          <FailedCard
            key={j.id}
            job={j}
            onRun={onRun}
          />
        ))
      ) : (
        <Card>
          <EmptyState
            icon="jobs"
            title="No failed jobs"
            hint="Every job in this workspace is running or done."
          />
        </Card>
      )}
      <QueueCard jobs={jobs.filter((j) => j.status === "queued")} />
    </div>
  );
}
