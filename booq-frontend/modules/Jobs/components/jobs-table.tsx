"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { Job } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button, IconButton } from "@/components/button/button";
import { Checkbox } from "@/components/checkbox/checkbox";
import type { SortingState } from "@tanstack/react-table";
import { DataTable, defineColumn } from "@/components/datatable/data-table";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Poster } from "@/components/media/poster";
import { Avatar } from "@/components/avatar/avatar";
import { Chip } from "@/components/badge/chip";
import { ProgressBar } from "@/components/progress/progress-bar";
import type { JobRunner } from "@/modules/Jobs/hooks/useJobActions";
import { RowMenu } from "@/modules/Jobs/components/row-menu";
import { StatusMenu } from "@/modules/Jobs/components/status-menu";
import { STATUS, TYPE } from "@/modules/Jobs/utils/constant";
import { relative } from "@/modules/Jobs/utils/helpers";

type Props = {
  jobs: Job[];
  limit: number;
  onMore: () => void;
  meName: string;
  selected: (id: string) => boolean;
  onSelect: (id: string) => void;
  onRun: JobRunner;
};

const ownerOf = (j: Job, meName: string) =>
  j.requestedBy === "user" ? meName : j.requestedBy === "agent" ? "Agent" : "Automation";

export function JobsTable({ jobs, limit, onMore, meName, selected, onSelect, onRun }: Props) {
  const router = useRouter();
  const [sorting, setSorting] = useState<SortingState>([{ id: "updatedAt", desc: true }]);
  const open = (j: Job) => router.push(`/jobs/${j.id}`);

  const columns = useMemo(
    () => [
      defineColumn<Job>({
        id: "sel",
        header: "",
        enableSorting: false,
        cell: ({ row: { original: j } }) => (
          <Checkbox
            label={`Select ${j.displayId}`}
            checked={selected(j.id)}
            onChange={() => onSelect(j.id)}
          />
        ),
      }),
      defineColumn<Job>({
        id: "short",
        header: "Job",
        accessorFn: (j) => j.shortTitle ?? "",
        cell: ({ row: { original: j } }) => (
          <div className="flex min-w-0 items-center gap-3">
            <Poster
              seed={j.shortId ?? j.id}
              width={38}
              height={38}
              radius={8}
              generating={j.status === "running" ? "" : undefined}
            />
            <div className="flex min-w-0 flex-col">
              <Link
                href={`/jobs/${j.id}`}
                className="max-w-44 truncate rounded text-[13px] font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue2"
              >
                {j.shortTitle ?? "No short"}
              </Link>
              <span className="font-mono text-[11px] text-t3">{j.displayId}</span>
            </div>
          </div>
        ),
      }),
      defineColumn<Job>({
        id: "type",
        header: "Type",
        accessorFn: (j) => TYPE[j.type].label,
        cell: ({ row: { original: j } }) => (
          <Chip tone={TYPE[j.type].tone}>{TYPE[j.type].label}</Chip>
        ),
      }),
      defineColumn<Job>({
        id: "progress",
        header: "Current step",
        accessorKey: "progress",
        cell: ({ row: { original: j } }) => (
          <div className="flex w-52 flex-col gap-1.5 2xl:w-72">
            <div className="flex items-center gap-2 text-[13px]">
              <span className="flex-1 truncate text-t2">
                {j.errorDetail ?? j.currentStep ?? "-"}
              </span>
              <b>{Math.round(j.progress * 100)}%</b>
            </div>
            <ProgressBar
              value={j.progress}
              tone={j.status === "failed" ? "red" : j.status === "done" ? "green" : "blue"}
              height={3}
            />
          </div>
        ),
      }),
      defineColumn<Job>({
        id: "platforms",
        header: "Targets",
        enableSorting: false,
        cell: ({ row }) => <PlatformLogos platforms={row.original.platforms} />,
      }),
      defineColumn<Job>({
        id: "owner",
        header: "Owner",
        enableSorting: false,
        cell: ({ row: { original: j } }) => (
          <Avatar
            name={ownerOf(j, meName)}
            size={28}
          />
        ),
      }),
      defineColumn<Job>({
        id: "rev",
        header: "Rev.",
        accessorKey: "revisionNo",
        cell: ({ row: { original: j } }) => (
          <span className="rounded-md bg-s2 px-2 py-0.5 text-xs text-t2">v{j.revisionNo}</span>
        ),
      }),
      defineColumn<Job>({
        id: "updatedAt",
        accessorKey: "updatedAt",
        header: "Updated",
        cell: (c) => <span className="whitespace-nowrap">{relative(c.getValue() as string)}</span>,
      }),
      defineColumn<Job>({
        id: "status",
        header: "Status",
        accessorFn: (j) => STATUS[j.status].label,
        cell: ({ row: { original: j } }) => (
          <StatusMenu
            job={j}
            onRun={onRun}
          />
        ),
      }),
      defineColumn<Job>({
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row: { original: j } }) => (
          <div className="flex justify-end gap-1.5">
            <IconButton
              icon="eye"
              label={`Open ${j.displayId}`}
              small
              onClick={() => open(j)}
            />
            <IconButton
              icon="refresh"
              label={
                j.status === "failed"
                  ? `Retry ${j.displayId}`
                  : `Request revision on ${j.displayId}`
              }
              small
              onClick={() => (j.status === "failed" ? onRun(j, "retry") : open(j))}
            />
            <RowMenu
              job={j}
              onRun={onRun}
            />
          </div>
        ),
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selected, meName, onRun],
  );

  return (
    <>
      <DataTable
        data={jobs}
        columns={columns}
        sorting={sorting}
        onSortingChange={setSorting}
        limit={limit}
        onRowClick={open}
        rowClassName={(j) => cn(selected(j.id) && "bg-blue2/10")}
      />
      <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">
        <span className="text-[13px] text-t3">
          Showing {Math.min(limit, jobs.length)} of {jobs.length} jobs
        </span>
        {jobs.length > limit && (
          <Button
            size="sm"
            onClick={onMore}
          >
            Load more
          </Button>
        )}
      </div>
    </>
  );
}
