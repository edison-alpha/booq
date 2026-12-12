"use client";

import { useRouter } from "next/navigation";
import type { Job } from "@/lib/api/types";
import { DropdownMenu } from "@/components/dropdown/dropdown-menu";
import { Icon } from "@/components/icon/icon";
import { StatusPill } from "@/components/status-badge/status-pill";
import type { JobRunner } from "@/modules/Jobs/hooks/useJobActions";
import { ACTIVE, STATUS } from "@/modules/Jobs/utils/constant";

export function StatusMenu({ job, onRun }: { job: Job; onRun: JobRunner }) {
  const status = STATUS[job.status];
  const router = useRouter();
  return (
    <DropdownMenu
      align="start"
      trigger={
        <button
          type="button"
          aria-label={`${job.displayId} status: ${status.label}`}
          className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue2"
        >
          <StatusPill tone={status.tone}>
            {status.label}
            <Icon
              name="chevronDown"
              size={11}
              className="opacity-70"
            />
          </StatusPill>
        </button>
      }
      items={[
        { icon: "eye", label: "Open job", onSelect: () => router.push(`/jobs/${job.id}`) },
        {
          icon: "refresh",
          label: "Retry job",
          hidden: job.status !== "failed",
          onSelect: () => onRun(job, "retry"),
        },
        {
          icon: "close",
          label: "Cancel job",
          hidden: !ACTIVE.includes(job.status),
          onSelect: () => onRun(job, "cancel"),
        },
      ]}
    />
  );
}
