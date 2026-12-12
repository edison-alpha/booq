"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Job } from "@/lib/api/types";
import { ActionBar, ActionBarItem } from "@/components/floating-action-bar/floating-action-bar";
import type { JobRunner } from "@/modules/Jobs/hooks/useJobActions";
import { ACTIVE } from "@/modules/Jobs/utils/constant";
import { exportJobsCsv } from "@/modules/Jobs/utils/helpers";

export function JobsBulkBar({
  jobs,
  onRun,
  onClear,
}: {
  jobs: Job[];
  onRun: JobRunner;
  onClear: () => void;
}) {
  const router = useRouter();
  const failed = jobs.filter((j) => j.status === "failed");
  const active = jobs.filter((j) => ACTIVE.includes(j.status));
  const runAll = (list: Job[], action: "retry" | "cancel") => {
    list.forEach((j) => onRun(j, action));
    onClear();
  };
  return (
    <ActionBar
      title={`${jobs.length} selected`}
      label="Selected jobs"
      onClear={onClear}
    >
      {jobs.length === 1 && (
        <ActionBarItem
          icon="eye"
          onClick={() => router.push(`/jobs/${jobs[0].id}`)}
        >
          Open
        </ActionBarItem>
      )}
      <ActionBarItem
        icon="refresh"
        disabled={!failed.length}
        onClick={() => runAll(failed, "retry")}
      >
        Retry{failed.length ? ` ${failed.length}` : ""}
      </ActionBarItem>
      <ActionBarItem
        icon="close"
        disabled={!active.length}
        onClick={() => runAll(active, "cancel")}
      >
        Cancel{active.length ? ` ${active.length}` : ""}
      </ActionBarItem>
      <ActionBarItem
        icon="download"
        onClick={() => exportJobsCsv(jobs)}
      >
        Export
      </ActionBarItem>
      <ActionBarItem
        icon="link"
        onClick={() => {
          void navigator.clipboard?.writeText(jobs.map((j) => j.displayId).join(", "));
          toast.success("IDs copied.");
        }}
      >
        Copy IDs
      </ActionBarItem>
    </ActionBar>
  );
}
