"use client";

import { useState } from "react";
import type { Job } from "@/lib/api/types";
import { AddButton, TextButton } from "@/components/button/button";
import { useUi } from "@/lib/stores/ui-store";
import { JobCard } from "@/modules/Jobs/components/job-card";
import type { JobRunner } from "@/modules/Jobs/hooks/useJobActions";
import { COLS } from "@/modules/Jobs/utils/constant";

const VISIBLE = 4;

export function JobBoard({
  jobs,
  onRun,
  meName,
}: {
  jobs: Job[];
  onRun: JobRunner;
  meName: string;
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  return (
    <div className="flex items-start gap-3.5 overflow-x-auto px-5 pb-5 [scrollbar-width:thin]">
      {COLS.map((c) => {
        const items = jobs
          .filter((j) => c.statuses.includes(j.status))
          .sort((x, y) => y.updatedAt.localeCompare(x.updatedAt));
        const open = expanded[c.label];
        return (
          <section
            key={c.label}
            aria-label={c.label}
            className="flex min-h-56 w-[300px] shrink-0 flex-col gap-3 rounded-card bg-s2 p-3"
          >
            <h3 className="flex items-center gap-2 px-1 pt-0.5 text-[13px] font-semibold">
              <i
                className="size-2 rounded-full"
                style={{ background: c.color }}
              />
              {c.label}
              <span className="ml-auto rounded-full bg-s3 px-2 py-0.5 text-[11px] font-medium text-t2">
                {items.length}
              </span>
            </h3>
            {(open ? items : items.slice(0, VISIBLE)).map((j) => (
              <JobCard
                key={j.id}
                job={j}
                meName={meName}
                onRun={onRun}
              />
            ))}
            {items.length > VISIBLE && (
              <TextButton onClick={() => setExpanded((m) => ({ ...m, [c.label]: !open }))}>
                {open ? "Show less" : `${items.length - VISIBLE} more`}
              </TextButton>
            )}
            {!items.length && <span className="px-1 py-2 text-xs text-t3">Nothing here.</span>}
            {c.label === "Queued" && (
              <AddButton onClick={() => useUi.getState().openModal("newjob")}>New job</AddButton>
            )}
          </section>
        );
      })}
    </div>
  );
}
