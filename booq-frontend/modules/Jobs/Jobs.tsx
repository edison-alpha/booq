"use client";

import { useJobs, useMe } from "@/lib/api/hooks";
import { useSelection } from "@/lib/hooks/use-selection";
import { Button } from "@/components/button/button";
import { Segmented } from "@/components/tabs/segmented";
import { Card } from "@/components/card/card";
import { PageHead } from "@/components/layout/page-head";
import { Select } from "@/components/select/select";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { TableSkeleton } from "@/components/loading/table-skeleton";
import { JobBoard } from "@/modules/Jobs/components/job-board";
import { JobsAlerts } from "@/modules/Jobs/components/jobs-alerts";
import { JobsBulkBar } from "@/modules/Jobs/components/jobs-bulk-bar";
import { JobsStats } from "@/modules/Jobs/components/jobs-stats";
import { JobsTable } from "@/modules/Jobs/components/jobs-table";
import { JobsToolbar } from "@/modules/Jobs/components/jobs-toolbar";
import { useJobActions } from "@/modules/Jobs/hooks/useJobActions";
import { useJobFilters } from "@/modules/Jobs/hooks/useJobFilters";
import { VIEWS } from "@/modules/Jobs/utils/constant";
import { exportJobsCsv } from "@/modules/Jobs/utils/helpers";

const VIEW_OPTIONS = VIEWS.map((v) => ({
  value: v,
  label: <span className="capitalize">{v}</span>,
}));

export function Jobs() {
  const q = useJobs();
  const meName = useMe().data?.name ?? "You";
  const jobs = q.data?.data ?? [];
  const f = useJobFilters(q.data?.data, meName);
  const run = useJobActions();
  const selection = useSelection();
  const selected = f.shown.filter((j) => selection.has(j.id));
  const hasRows = q.isSuccess && f.shown.length > 0;

  return (
    <>
      <PageHead
        title="Jobs"
        subtitle="Every video, render, caption and publish task in this workspace. Open a job to see each step or ask for a revision."
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Segmented
              label="View"
              value={f.view}
              onChange={f.setView}
              options={VIEW_OPTIONS}
            />
            <Select
              label="Owner"
              value={f.owner}
              onChange={f.setOwner}
              options={["All owners", meName, "Agent"]}
              className="h-10 bg-s1 px-4"
            />
            <Button
              icon="download"
              onClick={() => exportJobsCsv(f.shown)}
              className="bg-s1 hover:bg-s2"
            >
              Export
            </Button>
          </div>
        }
      />

      {f.view === "list" && <JobsStats jobs={jobs} />}

      <Card
        flush
        className="gap-0"
      >
        <JobsToolbar
          f={f}
          meName={meName}
        />
        {q.isPending && <TableSkeleton />}
        {q.isError && (
          <div className="p-5">
            <ErrorState
              message={q.error.message}
              onRetry={() => q.refetch()}
            />
          </div>
        )}
        {q.isSuccess && !f.shown.length && (
          <div className="p-5 pt-0">
            <EmptyState
              icon="jobs"
              title={jobs.length ? "No jobs match these filters" : "No jobs yet"}
              hint={
                jobs.length
                  ? "Try a wider range or clear the search."
                  : "Jobs appear after you create a video or run research."
              }
            />
          </div>
        )}
        {hasRows && f.view === "list" && (
          <JobsTable
            jobs={f.shown}
            limit={f.limit}
            onMore={f.showMore}
            meName={meName}
            selected={selection.has}
            onSelect={selection.toggle}
            onRun={run}
          />
        )}
        {hasRows && f.view === "board" && (
          <JobBoard
            jobs={f.filtered}
            onRun={run}
            meName={meName}
          />
        )}
      </Card>

      {f.view === "list" && q.isSuccess && (
        <JobsAlerts
          jobs={jobs}
          onRun={run}
        />
      )}
      {!!selected.length && (
        <JobsBulkBar
          jobs={selected}
          onRun={run}
          onClear={selection.clear}
        />
      )}
    </>
  );
}
