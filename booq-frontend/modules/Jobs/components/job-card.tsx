"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Job } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Poster } from "@/components/media/poster";
import { Avatar } from "@/components/avatar/avatar";
import { Chip } from "@/components/badge/chip";
import { ProgressBar } from "@/components/progress/progress-bar";
import { openOnClick } from "@/lib/row-nav";
import type { JobRunner } from "@/modules/Jobs/hooks/useJobActions";
import { TYPE } from "@/modules/Jobs/utils/constant";
import { relative } from "@/modules/Jobs/utils/helpers";

function CardAction({ job, onRun }: { job: Job; onRun: JobRunner }) {
  const router = useRouter();
  const open = () => router.push(`/jobs/${job.id}`);
  if (job.status === "failed")
    return (
      <Button
        size="sm"
        icon="refresh"
        onClick={() => onRun(job, "retry")}
      >
        Retry
      </Button>
    );
  if (job.status === "waiting_approval")
    return (
      <Button
        size="sm"
        variant="primary"
        icon="eye"
        onClick={open}
      >
        Review
      </Button>
    );
  if (job.status === "needs_revision")
    return (
      <Button
        size="sm"
        icon="script"
        onClick={open}
      >
        Open
      </Button>
    );
  return null;
}

function CardProgress({ job }: { job: Job }) {
  if (job.status === "queued")
    return (
      <span className="flex items-center gap-1.5 rounded-lg bg-s2 p-2 text-xs text-t2">
        <Icon
          name="clock"
          size={13}
        />
        Starts when a GPU frees up
      </span>
    );
  if (job.status === "done") return null;
  return (
    <div className="flex items-center gap-2.5 text-xs">
      <div className="min-w-0 flex-1">
        <ProgressBar
          value={job.progress}
          tone={job.status === "failed" ? "red" : "blue"}
          height={4}
        />
      </div>
      <span className="w-8 shrink-0 text-right font-semibold tabular-nums">
        {Math.round(job.progress * 100)}%
      </span>
    </div>
  );
}

/** Kanban card for one job. */
export function JobCard({ job, meName, onRun }: { job: Job; meName: string; onRun: JobRunner }) {
  const router = useRouter();
  const note = job.errorDetail ?? job.currentStep;
  return (
    <article
      onClick={openOnClick(() => router.push(`/jobs/${job.id}`))}
      className="flex min-w-0 cursor-pointer flex-col gap-3 rounded-[14px] bg-s1 p-3.5 ring-1 ring-line transition-colors hover:bg-s3"
    >
      <div className="flex items-start gap-3">
        <Poster
          seed={job.shortId ?? job.id}
          width={44}
          height={56}
          radius={8}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-mono text-[11px] text-t3">{job.displayId}</span>
          <Link
            href={`/jobs/${job.id}`}
            className="line-clamp-2 break-words rounded text-[13px] font-bold leading-snug outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue2"
          >
            {job.shortTitle ?? "No short"}
          </Link>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <Chip tone={TYPE[job.type].tone}>{TYPE[job.type].label}</Chip>
        <PlatformLogos platforms={job.platforms} />
      </div>
      {note && <p className="line-clamp-2 break-words text-xs leading-relaxed text-t2">{note}</p>}
      <CardProgress job={job} />
      <div className="flex items-center gap-2 border-t border-line pt-3 text-xs text-t3">
        <Avatar
          name={job.requestedBy === "user" ? meName : "Agent"}
          size={20}
        />
        <span className="min-w-0 flex-1 truncate">{relative(job.updatedAt)}</span>
        <CardAction
          job={job}
          onRun={onRun}
        />
      </div>
    </article>
  );
}
