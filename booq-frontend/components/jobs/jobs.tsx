"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { toast } from "sonner";
import { createColumnDef, getCoreRowModel, getSortedRowModel, useReactTable, flexRender, type SortingState } from "./table";
import { useJobAction, useJobs, useMe } from "@/lib/api/hooks";
import { PLATFORMS, type Job, type JobStatus } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button, IconButton } from "@/components/ui/button";
import { Icon, PlatformLogos } from "@/components/ui/icon";
import { Poster } from "@/components/ui/media";
import { Avatar, Card, Chip, IconTile, PageHead, ProgressBar, StatusPill } from "@/components/ui/primitives";
import { Checkbox } from "@/components/ui/checkbox";
import { SectionHead } from "@/components/ui/layout";
import { Select } from "@/components/ui/select";
import { openOnClick } from "@/lib/row-nav";
import { useUi } from "@/lib/stores/ui-store";
import { Tabs } from "@/components/ui/tabs";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";

type Tone = "gray" | "blue" | "amber" | "red" | "green";

const TABS = [
  { id: "all", label: "All", match: null },
  { id: "running", label: "Running", match: ["queued", "running", "waiting_provider", "paused"] },
  { id: "review", label: "Needs revision", match: ["needs_revision", "waiting_approval"] },
  { id: "failed", label: "Failed", match: ["failed"] },
  { id: "done", label: "Done", match: ["done", "canceled"] },
] as const satisfies readonly { id: string; label: string; match: readonly JobStatus[] | null }[];

const STATUS: Record<JobStatus, { label: string; tone: Tone }> = {
  queued: { label: "Queued", tone: "gray" },
  running: { label: "Rendering", tone: "blue" },
  waiting_provider: { label: "Waiting for provider", tone: "blue" },
  paused: { label: "Paused", tone: "amber" },
  waiting_approval: { label: "Waiting approval", tone: "amber" },
  needs_revision: { label: "Needs revision", tone: "amber" },
  failed: { label: "Failed", tone: "red" },
  canceled: { label: "Canceled", tone: "gray" },
  done: { label: "Done", tone: "green" },
};

const TYPE: Record<Job["type"], { label: string; tone: "blue" | "violet" | "green" | "amber" | "cyan" | "pink" | "gray" }> = {
  create_video: { label: "Create video", tone: "blue" },
  re_render: { label: "Re-render", tone: "violet" },
  voice_over: { label: "Voice-over", tone: "amber" },
  captions: { label: "Captions", tone: "cyan" },
  thumbnail: { label: "Thumbnail", tone: "pink" },
  publish: { label: "Publish", tone: "green" },
  script_generate: { label: "Script", tone: "gray" },
  research: { label: "Research", tone: "gray" },
  inbox_sync: { label: "Inbox sync", tone: "gray" },
  export: { label: "Export", tone: "gray" },
};

const ACTIVE: JobStatus[] = ["queued", "running", "waiting_provider", "paused"];
const PAGE = 9;
const RANGES = { "Last 24 hours": 1, "Last 7 days": 7, "Last 30 days": 30 } as const;
type RangeKey = keyof typeof RANGES;
const VIEWS = ["list", "board"] as const;

const ALL_TYPES = "All types";
const ALL_PLATFORMS = "All platforms";

function Kpi({ icon, label, value, delta, down }: { icon: Parameters<typeof IconTile>[0]["icon"]; label: string; value: string; delta?: string; down?: boolean }) {
  return (
    <Card className="gap-3.5">
      <IconTile icon={icon} />
      <span className="text-[13px] text-t2">{label}</span>
      <div className="flex items-center gap-2.5">
        <b className="text-[28px] font-semibold leading-none tracking-tight">{value}</b>
        {delta && (
          <span className={cn("rounded-[7px] px-[7px] py-0.5 text-xs font-semibold", down ? "bg-red/15 text-red" : "bg-green/15 text-green")}>{delta}</span>
        )}
      </div>
    </Card>
  );
}

export function Jobs() {
  const q = useJobs();
  const me = useMe();
  const action = useJobAction();
  const router = useRouter();
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS.map((t) => t.id)).withDefault("all"));
  const [view, setView] = useQueryState("view", parseAsStringLiteral(VIEWS).withDefault("list"));
  const [search, setSearch] = useQueryState("q", parseAsString.withDefault(""));
  const [type, setType] = useState<string>(ALL_TYPES);
  const [plat, setPlat] = useState<string>(ALL_PLATFORMS);
  const [range, setRange] = useState<RangeKey>("Last 7 days");
  const [owner, setOwner] = useState("All owners");
  const [limit, setLimit] = useState(PAGE);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [sorting, setSorting] = useState<SortingState>([{ id: "updatedAt", desc: true }]);

  const jobs = q.data?.data;
  const meName = me.data?.name ?? "You";

  const base = useMemo(() => {
    const cutoff = Date.now() - RANGES[range] * 86_400_000;
    const term = search.trim().toLowerCase();
    return (jobs ?? []).filter((j) => {
      if (new Date(j.updatedAt).getTime() < cutoff) return false;
      if (type !== ALL_TYPES && TYPE[j.type].label !== type) return false;
      if (plat !== ALL_PLATFORMS && !j.platforms.includes(plat as never)) return false;
      if (owner === meName && j.requestedBy !== "user") return false;
      if (owner === "Agent" && j.requestedBy !== "agent") return false;
      if (term && !`${j.shortTitle ?? ""} ${j.displayId}`.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [jobs, range, type, plat, owner, search, meName]);

  const counts = useMemo(
    () => Object.fromEntries(TABS.map((t) => [t.id, base.filter((j) => !t.match || (t.match as readonly JobStatus[]).includes(j.status)).length])) as Record<(typeof TABS)[number]["id"], number>,
    [base],
  );
  const shown = useMemo(() => {
    const m = TABS.find((t) => t.id === tab)?.match as readonly JobStatus[] | null | undefined;
    return base.filter((j) => !m || m.includes(j.status));
  }, [base, tab]);

  const run = (job: Job, a: "retry" | "cancel") =>
    action.mutate({ id: job.id, action: a }, { onSuccess: () => toast.success(a === "retry" ? `${job.displayId} queued again.` : `${job.displayId} canceled.`), onError: (e) => toast.error(e.message) });

  const toggle = (id: string) =>
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const ownerOf = (j: Job) => (j.requestedBy === "user" ? meName : j.requestedBy === "agent" ? "Agent" : "Automation");

  const columns = useMemo(
    () => [
      createColumnDef<Job>({
        id: "sel",
        header: "",
        enableSorting: false,
        cell: ({ row: { original: j } }) => (
          <Checkbox label={`Select ${j.displayId}`} checked={sel.has(j.id)} onChange={() => toggle(j.id)} />
        ),
      }),
      createColumnDef<Job>({
        id: "short",
        header: "Job",
        accessorFn: (j) => j.shortTitle ?? "",
        cell: ({ row: { original: j } }) => (
          <div className="flex min-w-0 items-center gap-3">
            <Poster seed={j.shortId ?? j.id} width={38} height={38} radius={8} generating={j.status === "running" ? "" : undefined} />
            <div className="flex min-w-0 flex-col">
              <Link href={`/jobs/${j.id}`} className="max-w-44 truncate rounded text-[13px] font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue2">
                {j.shortTitle ?? "No short"}
              </Link>
              <span className="font-mono text-[11px] text-t3">{j.displayId}</span>
            </div>
          </div>
        ),
      }),
      createColumnDef<Job>({ id: "type", header: "Type", accessorFn: (j) => TYPE[j.type].label, cell: ({ row: { original: j } }) => <Chip tone={TYPE[j.type].tone}>{TYPE[j.type].label}</Chip> }),
      createColumnDef<Job>({
        id: "progress",
        header: "Current step",
        accessorKey: "progress",
        cell: ({ row: { original: j } }) => (
          <div className="flex w-52 flex-col gap-1.5 2xl:w-72">
            <div className="flex items-center gap-2 text-[13px]">
              <span className="flex-1 truncate text-t2">{j.errorDetail ?? j.currentStep ?? "-"}</span>
              <b>{Math.round(j.progress * 100)}%</b>
            </div>
            <ProgressBar value={j.progress} tone={j.status === "failed" ? "red" : j.status === "waiting_approval" || j.status === "needs_revision" ? "blue" : j.status === "done" ? "green" : "blue"} height={3} />
          </div>
        ),
      }),
      createColumnDef<Job>({ id: "platforms", header: "Targets", enableSorting: false, cell: ({ row }) => <PlatformLogos platforms={row.original.platforms} /> }),
      createColumnDef<Job>({ id: "owner", header: "Owner", enableSorting: false, cell: ({ row: { original: j } }) => <Avatar name={ownerOf(j)} size={28} /> }),
      createColumnDef<Job>({
        id: "rev",
        header: "Rev.",
        accessorKey: "revisionNo",
        cell: ({ row: { original: j } }) => <span className="rounded-md bg-s2 px-2 py-0.5 text-xs text-t2">v{j.revisionNo}</span>,
      }),
      createColumnDef<Job>({ id: "updatedAt", accessorKey: "updatedAt", header: "Updated", cell: (c) => <span className="whitespace-nowrap">{relative(c.getValue() as string)}</span> }),
      createColumnDef<Job>({
        id: "status",
        header: "Status",
        accessorFn: (j) => STATUS[j.status].label,
        cell: ({ row: { original: j } }) => <StatusMenu job={j} onRun={run} />,
      }),
      createColumnDef<Job>({
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row: { original: j } }) => (
          <div className="flex justify-end gap-1.5">
            <IconButton icon="eye" label={`Open ${j.displayId}`} small onClick={() => router.push(`/jobs/${j.id}`)} />
            <IconButton icon="refresh" label={j.status === "failed" ? `Retry ${j.displayId}` : `Request revision on ${j.displayId}`} small onClick={() => (j.status === "failed" ? run(j, "retry") : router.push(`/jobs/${j.id}`))} />
            <RowMenu job={j} onRun={run} />
          </div>
        ),
      }),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sel, meName],
  );

  const table = useReactTable({
    data: shown,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  const rows = table.getRowModel().rows;
  const visible = rows.slice(0, limit);

  const all = jobs ?? [];
  const running = all.filter((j) => ACTIVE.includes(j.status)).length;
  const revs = all.filter((j) => j.revisionNo > 1).length;
  const finished = all.filter((j) => j.status === "done" || j.status === "failed");
  const success = finished.length ? (finished.filter((j) => j.status === "done").length / finished.length) * 100 : 0;

  const selected = shown.filter((j) => sel.has(j.id));
  const failedSel = selected.filter((j) => j.status === "failed");
  const activeSel = selected.filter((j) => ACTIVE.includes(j.status));
  const exportCsv = (list: Job[] = shown) => {
    const head = ["id", "short", "type", "status", "progress", "revision", "updated"];
    const body = list.map((j) => [j.displayId, j.shortTitle ?? "", TYPE[j.type].label, STATUS[j.status].label, Math.round(j.progress * 100), j.revisionNo, j.updatedAt]);
    const csv = [head, ...body].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "jobs.csv";
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("Exported jobs.csv.");
  };

  
  return (
    <>
      <PageHead
        title="Jobs"
        subtitle="Every video, render, caption and publish task in Bia Studio. Open a job to see each step or ask for a revision."
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <div role="tablist" aria-label="View" className="inline-flex gap-0.5 rounded-full bg-s1 p-[3px]">
              {VIEWS.map((v) => (
                <button key={v} role="tab" aria-selected={view === v} onClick={() => void setView(v)} className={cn("h-[30px] rounded-full px-3.5 text-[13px] font-medium capitalize outline-none focus-visible:ring-2 focus-visible:ring-blue2", view === v ? "bg-s4 text-t1" : "text-t2 hover:text-t1")}>
                  {v}
                </button>
              ))}
            </div>
            <Select label="Owner" value={owner} onChange={setOwner} options={["All owners", meName, "Agent"]} className="h-10 bg-s1 px-4" />
            <Button onClick={() => exportCsv()} className="bg-s1 hover:bg-s2">
              <Icon name="download" size={16} />
              Export
            </Button>
          </div>
        }
      />

      {view === "list" && (
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi icon="jobs" label="Running now" value={String(running)} delta={running ? `+${running}` : undefined} />
        <Kpi icon="clock" label="Avg. time to publish" value="18m 40s" delta="-3m" />
        <Kpi icon="refresh" label="Revisions this week" value={String(revs)} delta={revs ? `+${revs}` : undefined} down />
        <Kpi icon="check" label="Success rate" value={`${success.toFixed(1)}%`} />
      </div>
      )}

      <Card flush className="gap-0">
        <div className="flex flex-wrap items-center gap-3 p-5 pb-4">
          {view === "list" ? (
            <Tabs label="Filter status" value={tab} onChange={(v) => { void setTab(v); setLimit(PAGE); }} items={TABS.map((t) => ({ value: t.id, label: t.label, count: counts[t.id] }))} />
          ) : (
            <button aria-pressed={owner === meName} onClick={() => setOwner(owner === meName ? "All owners" : meName)} className={cn("inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-blue2", owner === meName ? "bg-blue/20 text-blue2" : "bg-s2 hover:bg-s3")}>
              <Icon name="user" size={15} />
              Only mine
            </button>
          )}
          <span className="flex-1" />
          <Select label="Type" value={type} onChange={setType} options={[ALL_TYPES, ...[...new Set(Object.values(TYPE).map((t) => t.label))]]} />
          <Select label="Platform" value={plat} onChange={setPlat} options={[ALL_PLATFORMS, ...PLATFORMS]} />
          <Select label="Range" value={range} onChange={(v) => setRange(v)} options={Object.keys(RANGES) as RangeKey[]} />
          <label className="flex h-9 w-56 items-center gap-2 rounded-full bg-s2 px-3.5 text-t3 focus-within:ring-2 focus-within:ring-blue2">
            <Icon name="search" size={15} />
            <span className="sr-only">Search jobs</span>
            <input value={search} onChange={(e) => void setSearch(e.target.value || null)} placeholder="Search jobs" className="w-full bg-transparent text-[13px] text-t1 outline-none placeholder:text-t3" />
          </label>
        </div>

        {q.isPending && <TableSkeleton />}
        {q.isError && <div className="p-5"><ErrorState message={q.error.message} onRetry={() => q.refetch()} /></div>}
        {q.isSuccess && shown.length === 0 && (
          <div className="p-5 pt-0">
            <EmptyState icon="jobs" title={jobs?.length ? "No jobs match these filters" : "No jobs yet"} hint={jobs?.length ? "Try a wider range or clear the search." : "Jobs appear after you create a video or run research."} />
          </div>
        )}

        {q.isSuccess && shown.length > 0 && view === "list" && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  {table.getHeaderGroups().map((hg) => (
                    <tr key={hg.id} className="text-xs text-t3">
                      {hg.headers.map((h) => (
                        <th key={h.id} className="whitespace-nowrap px-2 py-3 font-medium first:pl-5 last:pr-5 [&:last-child]:text-right" aria-sort={ariaSort(h.column.getIsSorted())}>
                          {h.column.getCanSort() ? (
                            <button className="inline-flex items-center gap-1 hover:text-t1" onClick={h.column.getToggleSortingHandler()}>
                              {flexRender(h.column.columnDef.header, h.getContext())}
                              {{ asc: " ↑", desc: " ↓" }[h.column.getIsSorted() as string] ?? ""}
                            </button>
                          ) : (
                            flexRender(h.column.columnDef.header, h.getContext())
                          )}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {visible.map((r) => (
                    <tr key={r.id} onClick={openOnClick(() => router.push(`/jobs/${r.original.id}`))} className={cn("cursor-pointer border-t border-line transition-colors hover:bg-t1/[0.03]", sel.has(r.original.id) && "bg-blue2/10")}>
                      {r.getVisibleCells().map((c) => (
                        <td key={c.id} className="px-2 py-[19px] align-middle first:pl-5 last:pr-5">
                          {flexRender(c.column.columnDef.cell, c.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">
              <span className="text-[13px] text-t3">
                Showing {visible.length} of {rows.length} jobs
              </span>
              {rows.length > limit && (
                <Button size="sm" onClick={() => setLimit((l) => l + PAGE)}>
                  Load more
                </Button>
              )}
            </div>
          </>
        )}

        {q.isSuccess && shown.length > 0 && view === "board" && <JobBoard jobs={base} onRun={run} meName={meName} />}
      </Card>

      {view === "list" && q.isSuccess && (
        <div className="grid gap-4 lg:grid-cols-2">
          {all.filter((j) => j.status === "failed").length ? (
            all.filter((j) => j.status === "failed").map((j) => (
              <Card key={j.id} className="border border-red/30">
                <div className="flex items-start gap-3">
                  <IconTile icon="warning" size={36} className="bg-red/15 text-red" />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <b>
                      {j.displayId} {TYPE[j.type].label.toLowerCase()} stopped
                    </b>
                    <span className="text-[13px] text-t2">{j.errorDetail ?? "The step failed. Retry it, or open the job to see the log."}</span>
                    <div className="mt-1.5 flex gap-2">
                      <Button size="sm" variant="primary" icon="refresh" onClick={() => run(j, "retry")}>
                        Fix and re-render
                      </Button>
                      <Button size="sm" onClick={() => router.push(`/jobs/${j.id}`)}>
                        View log
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ))
          ) : (
            <Card>
              <EmptyState icon="jobs" title="No failed jobs" hint="Every job in this workspace is running or done." />
            </Card>
          )}
          <Card>
            <SectionHead title="Queue" subtitle="Renders run two at a time on this plan" />
            <div className="flex flex-col gap-2.5">
              {all.filter((j) => j.status === "queued").map((j) => (
                <Link key={j.id} href={`/jobs/${j.id}`} className="flex items-center gap-2.5 rounded-lg text-[13px] outline-none hover:text-blue2 focus-visible:ring-2 focus-visible:ring-blue2">
                  <Icon name="clock" size={15} className="text-t3" />
                  <span className="min-w-0 flex-1 truncate">{j.shortTitle ?? j.displayId}</span>
                  <span className="font-mono text-xs text-t3">{j.displayId}</span>
                </Link>
              ))}
              {!all.some((j) => j.status === "queued") && <span className="text-[13px] text-t3">Nothing is waiting.</span>}
            </div>
          </Card>
        </div>
      )}
      {selected.length > 0 && (
        <div role="toolbar" aria-label="Selected jobs" className="fixed bottom-6 left-1/2 z-[120] flex max-w-[calc(100vw-24px)] -translate-x-1/2 animate-[ddpop_.15s_ease-out] items-center gap-1 overflow-x-auto rounded-full bg-[#1b1b1b] p-1.5 pl-4 text-[13px] shadow-pop ring-1 ring-s3 [scrollbar-width:none]">
          <b className="mr-2 whitespace-nowrap">{selected.length} selected</b>
          {selected.length === 1 && (
            <BarBtn icon="eye" onClick={() => router.push(`/jobs/${selected[0].id}`)}>Open</BarBtn>
          )}
          <BarBtn icon="refresh" disabled={!failedSel.length} onClick={() => { failedSel.forEach((j) => run(j, "retry")); setSel(new Set()); }}>
            Retry{failedSel.length ? ` ${failedSel.length}` : ""}
          </BarBtn>
          <BarBtn icon="close" disabled={!activeSel.length} onClick={() => { activeSel.forEach((j) => run(j, "cancel")); setSel(new Set()); }}>
            Cancel{activeSel.length ? ` ${activeSel.length}` : ""}
          </BarBtn>
          <BarBtn icon="download" onClick={() => exportCsv(selected)}>Export</BarBtn>
          <BarBtn icon="link" onClick={() => { void navigator.clipboard?.writeText(selected.map((j) => j.displayId).join(", ")); toast.success("IDs copied."); }}>Copy IDs</BarBtn>
          <button aria-label="Clear selection" onClick={() => setSel(new Set())} className="ml-1 grid size-8 shrink-0 place-items-center rounded-full text-t2 outline-none hover:bg-s3 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2">
            <Icon name="close" size={14} />
          </button>
        </div>
      )}

    </>
  );
}

function StatusMenu({ job, onRun }: { job: Job; onRun: (j: Job, a: "retry" | "cancel") => void }) {
  const s = STATUS[job.status];
  const router = useRouter();
  return (
    <Dropdown.Root>
      <Dropdown.Trigger aria-label={`${job.displayId} status: ${s.label}`} className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue2">
        <StatusPill tone={s.tone}>
          {s.label}
          <Icon name="chevronDown" size={11} className="opacity-70" />
        </StatusPill>
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content align="start" sideOffset={4} className="dd z-[170]">
          <Dropdown.Item className="mi" onSelect={() => router.push(`/jobs/${job.id}`)}>
            <Icon name="eye" size={15} /> Open job
          </Dropdown.Item>
          {job.status === "failed" && (
            <Dropdown.Item className="mi" onSelect={() => onRun(job, "retry")}>
              <Icon name="refresh" size={15} /> Retry job
            </Dropdown.Item>
          )}
          {ACTIVE.includes(job.status) && (
            <Dropdown.Item className="mi" onSelect={() => onRun(job, "cancel")}>
              <Icon name="close" size={15} /> Cancel job
            </Dropdown.Item>
          )}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

function RowMenu({ job, onRun }: { job: Job; onRun: (j: Job, a: "retry" | "cancel") => void }) {
  const router = useRouter();
  return (
    <Dropdown.Root>
      <Dropdown.Trigger aria-label={`More actions for ${job.displayId}`} className="grid size-[30px] place-items-center rounded-full bg-s2 outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2">
        <Icon name="more" size={16} />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content align="end" sideOffset={4} className="dd z-[170]">
          <Dropdown.Item className="mi" onSelect={() => router.push(`/jobs/${job.id}`)}>
            <Icon name="eye" size={15} /> Open job
          </Dropdown.Item>
          {job.shortId && (
            <Dropdown.Item className="mi" onSelect={() => router.push(`/shorts/${job.shortId}`)}>
              <Icon name="film" size={15} /> Open short
            </Dropdown.Item>
          )}
          <Dropdown.Item
            className="mi"
            onSelect={() => {
              void navigator.clipboard?.writeText(`${location.origin}/jobs/${job.id}`);
              toast.success("Link copied.");
            }}
          >
            <Icon name="link" size={15} /> Copy link
          </Dropdown.Item>
          {job.status === "failed" && (
            <Dropdown.Item className="mi" onSelect={() => onRun(job, "retry")}>
              <Icon name="refresh" size={15} /> Retry
            </Dropdown.Item>
          )}
          {ACTIVE.includes(job.status) && (
            <Dropdown.Item className="mi text-red" onSelect={() => onRun(job, "cancel")}>
              <Icon name="close" size={15} /> Cancel
            </Dropdown.Item>
          )}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

const COLS: { label: string; statuses: JobStatus[]; color: string }[] = [
  { label: "Queued", statuses: ["queued", "waiting_provider", "paused"], color: "var(--t3)" },
  { label: "Running", statuses: ["running"], color: "var(--color-blue2)" },
  { label: "Needs revision", statuses: ["needs_revision"], color: "var(--color-amber)" },
  { label: "Waiting approval", statuses: ["waiting_approval"], color: "var(--color-violet)" },
  { label: "Failed", statuses: ["failed"], color: "var(--color-red)" },
  { label: "Done", statuses: ["done", "canceled"], color: "var(--color-green)" },
];

function JobBoard({ jobs, onRun, meName }: { jobs: Job[]; onRun: (j: Job, a: "retry" | "cancel") => void; meName: string }) {
  const router = useRouter();
  const [more, setMore] = useState<Record<string, boolean>>({});
  return (
    <div className="grid auto-cols-[minmax(272px,1fr)] grid-flow-col items-start gap-3.5 overflow-x-auto px-5 pb-5">
      {COLS.map((c) => {
        const items = jobs.filter((j) => c.statuses.includes(j.status)).sort((x, y) => y.updatedAt.localeCompare(x.updatedAt));
        const shownItems = more[c.label] ? items : items.slice(0, 3);
        return (
          <section key={c.label} aria-label={c.label} className="flex min-h-56 flex-col gap-2.5 rounded-card bg-s2 p-3">
            <h3 className="flex items-center gap-2 text-[13px] font-semibold">
              <i className="size-2 rounded-full" style={{ background: c.color }} />
              {c.label} <span className="font-normal text-t3">{items.length}</span>
            </h3>
            {shownItems.map((j) => (
              <article key={j.id} onClick={openOnClick(() => router.push(`/jobs/${j.id}`))} className="flex cursor-pointer flex-col gap-2.5 rounded-[14px] bg-s1 p-3 hover:bg-s3">
                <div className="flex items-start gap-2.5">
                  <Poster seed={j.shortId ?? j.id} width={40} height={48} radius={8} />
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="font-mono text-[11px] text-t3">{j.displayId}</span>
                    <Link href={`/jobs/${j.id}`} className="rounded text-[13px] font-bold leading-snug outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue2">
                      {j.shortTitle ?? "No short"}
                    </Link>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Chip tone={TYPE[j.type].tone}>{TYPE[j.type].label}</Chip>
                  <PlatformLogos platforms={j.platforms} />
                </div>
                <span className="text-xs text-t2">{j.errorDetail ?? j.currentStep ?? "-"}</span>
                {j.status === "queued" ? (
                  <span className="flex items-center gap-1.5 rounded-lg bg-s2 p-2 text-xs text-t2">
                    <Icon name="clock" size={13} />
                    Starts when a GPU frees up
                  </span>
                ) : j.status !== "done" ? (
                  <div className="flex items-center gap-2 text-xs">
                    <ProgressBar value={j.progress} tone={j.status === "failed" ? "red" : "blue"} height={3} />
                    <span>{Math.round(j.progress * 100)}%</span>
                  </div>
                ) : null}
                <div className="flex items-center gap-2 text-xs text-t3">
                  <Avatar name={j.requestedBy === "user" ? meName : "Agent"} size={18} />
                  <span className="flex-1">Updated {relative(j.updatedAt)}</span>
                  {j.status === "failed" ? (
                    <Button size="sm" icon="refresh" onClick={() => onRun(j, "retry")}>
                      Retry
                    </Button>
                  ) : j.status === "waiting_approval" ? (
                    <Button size="sm" variant="primary" icon="eye" onClick={() => router.push(`/jobs/${j.id}`)}>
                      Review
                    </Button>
                  ) : j.status === "needs_revision" ? (
                    <Button size="sm" icon="script" onClick={() => router.push(`/jobs/${j.id}`)}>
                      Open
                    </Button>
                  ) : null}
                </div>
              </article>
            ))}
            {items.length > 3 && (
              <button onClick={() => setMore((m) => ({ ...m, [c.label]: !m[c.label] }))} className="rounded-xl py-1.5 text-[13px] font-medium text-t2 hover:bg-s3 hover:text-t1">
                {more[c.label] ? "Show less" : `${items.length - 3} more`}
              </button>
            )}
            {items.length === 0 && <span className="px-1 py-2 text-xs text-t3">Nothing here.</span>}
            {c.label === "Queued" && (
              <button onClick={() => useUi.getState().openModal("newjob")} className="flex h-9 items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-s4 text-[13px] text-t3 hover:border-t3 hover:text-t1">
                <Icon name="plus" size={14} />
                New job
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}

const ariaSort = (s: false | "asc" | "desc") => (s === "asc" ? "ascending" : s === "desc" ? "descending" : "none");

function relative(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

function BarBtn({ icon, children, onClick, disabled }: { icon: Parameters<typeof Icon>[0]["name"]; children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 font-medium outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2 disabled:pointer-events-none disabled:opacity-40">
      <Icon name={icon} size={14} />
      {children}
    </button>
  );
}
