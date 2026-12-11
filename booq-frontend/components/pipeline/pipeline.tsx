"use client";

import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import * as Popover from "@radix-ui/react-popover";
import { format, isThisWeek, isToday, isTomorrow, isPast, startOfDay } from "date-fns";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useJobs, useMoveShort, useShorts } from "@/lib/api/hooks";
import { useMembers } from "@/lib/api/resources";
import { PLATFORMS, STAGES, type Job, type Platform, type Short, type Stage } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { C, MODEL_LABEL, SERIES_COLOR, STAGE_COLOR } from "@/lib/pipeline-meta";
import { useUi } from "@/lib/stores/ui-store";
import { Button, IconButton } from "@/components/ui/button";
import { Icon, Logo, PlatformLogos } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/overlay";
import { Avatar, Chip, PageHead, ProgressBar , StatusTag } from "@/components/ui/primitives";
import { BoardSkeleton, EmptyState, ErrorState } from "@/components/ui/states";
import { NewShortDialog } from "./new-short-dialog";
import { AutomationsDialog } from "./automations-dialog";
import type { IconName } from "@/lib/icons";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { openOnClick } from "@/lib/row-nav";

const VIEWS = ["board", "list", "timeline"] as const;
const GROUPS = ["Stage", "Series", "Owner"] as const;
const SHOW_IMG: Stage[] = ["Producing", "Needs revision", "Ready to post", "Published"];
const compact = (n: number) => Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

export function dueText(s: Short) {
  if (!s.dueDate) return "No date";
  const d = new Date(s.dueDate);
  if (isToday(d)) return "Today";
  if (isTomorrow(d)) return "Tomorrow";
  if (isPast(startOfDay(d)) && !["Published", "Scheduled"].includes(s.stage)) return `Overdue · ${format(d, "MMM d")}`;
  return format(d, "MMM d");
}

export function Cover({ s, height = 110, play, duration }: { s: Short; height?: number | string; play?: boolean; duration?: string | null }) {
  return (
    <div className="relative w-full shrink-0 overflow-hidden rounded-[10px] bg-s3" style={{ height }}>
      {s.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/media/${s.cover}.jpg`} alt="" className="size-full object-cover" />
      )}
      {play && (
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid size-9 place-items-center rounded-full bg-black/45 backdrop-blur">
            <Icon name="play" size={16} className="text-white" />
          </span>
        </span>
      )}
      {duration && <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[11px] text-white">{duration}</span>}
    </div>
  );
}

export function SeriesChip({ series }: { series: string | null }) {
  return series ? <Chip color={SERIES_COLOR[series] ?? C.gray}>{series}</Chip> : null;
}

export function Owners({ owners, size = 18 }: { owners: string[]; size?: number }) {
  return (
    <span className="inline-flex -space-x-1.5">
      {owners.map((o) => (
        <span key={o} className="rounded-full ring-2 ring-s2">
          <Avatar name={o} size={size} />
        </span>
      ))}
    </span>
  );
}

function RowMenu({ s }: { s: Short }) {
  const router = useRouter();
  const move = useMoveShort();
  const item = "mi";
  return (
    <Dropdown.Root>
      <Dropdown.Trigger asChild>
        <IconButton icon="more" label={`Actions for ${s.title}`} tone="plain" small onPointerDown={(e) => e.stopPropagation()} />
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content align="end" sideOffset={4} className="z-[80] dd">
          <Dropdown.Item className={item} onSelect={() => router.push(`/shorts/${s.id}`)}>
            <Icon name="eye" size={16} /> Open short
          </Dropdown.Item>
          {s.currentJobId && (
            <Dropdown.Item className={item} onSelect={() => router.push(`/jobs/${s.currentJobId}`)}>
              <Icon name="jobs" size={16} /> Open job
            </Dropdown.Item>
          )}
          <Dropdown.Item className={item} onSelect={() => router.push(`/script?short=${s.id}`)}>
            <Icon name="script" size={16} /> Write script
          </Dropdown.Item>
          <Dropdown.Separator className="my-1 h-px bg-line" />
          <Dropdown.Sub>
            <Dropdown.SubTrigger className={item}>
              <Icon name="layers" size={16} /> Move to
              <Icon name="chevronRight" size={14} className="ml-auto" />
            </Dropdown.SubTrigger>
            <Dropdown.Portal>
              <Dropdown.SubContent className="z-[90] dd">
                {STAGES.filter((st) => st !== s.stage).map((st) => (
                  <Dropdown.Item key={st} className={item} onSelect={() => move.mutate({ id: s.id, stage: st }, { onSuccess: () => toast.success(`Moved to ${st}.`), onError: (e) => toast.error(e.message) })}>
                    <i className="size-2 rounded-full" style={{ background: STAGE_COLOR[st] }} /> {st}
                  </Dropdown.Item>
                ))}
              </Dropdown.SubContent>
            </Dropdown.Portal>
          </Dropdown.Sub>
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  );
}

function CardBody({ s, job }: { s: Short; job?: Job }) {
  const open = useUi((u) => u.openModal);
  const router = useRouter();
  const note = s.notes && <span className="text-xs text-t3">{s.notes}</span>;
  switch (s.stage) {
    case "Ideas":
      return <>{note}</>;
    case "Scripting":
      return (
        <>
          {note}
          {s.draftProgress != null && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 text-xs">
                <Logo name={s.model === "GPT-5" ? "OpenAI" : (s.model ?? "Claude")} size={14} />
                <span className="flex-1 text-t3">{s.model ? (MODEL_LABEL[s.model] ?? s.model) : "Claude"}</span>
                <span className="text-t3">{Math.round(s.draftProgress * 100)}%</span>
              </div>
              <ProgressBar value={s.draftProgress} height={3} />
            </div>
          )}
        </>
      );
    case "Producing":
      return job ? (
        <>
          <span className="text-xs text-t3">{job.currentStep}</span>
          <div className="flex flex-col gap-1.5">
            <div className="flex text-xs">
              <span className="flex-1 text-t3">Job progress</span>
              <span>{Math.round(job.progress * 100)}%</span>
            </div>
            <ProgressBar value={job.progress} color={job.status === "failed" ? C.red : C.blue} height={3} />
          </div>
        </>
      ) : null;
    case "Needs revision":
      return (
        <>
          {note}
          <span className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-amber/15 px-2 py-1 text-xs text-amber">
            <Icon name="undo" size={13} />
            Revision: {s.revisionNote ?? "requested"}
          </span>
        </>
      );
    case "Ready to post":
      return (
        <>
          {note}
          <div className="flex gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
            <Button size="sm" variant="primary" icon="check" onClick={() => router.push(`/composer?short=${s.id}`)}>
              Approve
            </Button>
            <Button size="sm" variant="quiet" onClick={() => router.push(`/shorts/${s.id}`)}>
              Review
            </Button>
          </div>
        </>
      );
    case "Scheduled":
      return (
        <div className="flex items-center gap-1.5 text-xs">
          <Icon name="calendar" size={13} className="text-blue2" />
          <span className="flex-1">
            {s.scheduledAt ? `${isToday(new Date(s.scheduledAt)) ? "Today" : format(new Date(s.scheduledAt), "MMM d")} · ${s.time ?? format(new Date(s.scheduledAt), "HH:mm")}` : ""}
          </span>
          <span className="flex items-center gap-1 text-t3">
            <Logo name="GoogleCalendar" size={12} />
            Synced
          </span>
        </div>
      );
    case "Published":
      return (
        <div className="flex items-center text-xs">
          <span className="flex flex-1 items-center gap-1.5">
            <Icon name="eye" size={13} />
            {compact(s.views ?? 0)} views
          </span>
          <span style={{ color: (s.engagement ?? 0) > 5 ? C.green : C.red }}>{s.engagement ?? 0}% engagement</span>
        </div>
      );
  }
  void open;
}

function ShortCard({ short, job, overlay, draggable = true }: { short: Short; job?: Job; overlay?: boolean; draggable?: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: short.id, disabled: !draggable || overlay });
  const showImg = SHOW_IMG.includes(short.stage) || (short.stage === "Scheduled" && short.id === "S-119");
  const due = dueText(short);
  const router = useRouter();
  return (
    <motion.article
      layout={!overlay}
      ref={overlay ? undefined : setNodeRef}
      {...(overlay || !draggable ? {} : { ...attributes, ...listeners })}
      onClick={overlay ? undefined : openOnClick(() => router.push(`/shorts/${short.id}`))}
      className={cn(
        "flex cursor-pointer touch-none flex-col gap-2.5 rounded-[14px] bg-s2 p-3 hover:bg-s3 outline-none focus-visible:ring-2 focus-visible:ring-blue2",
        draggable && "cursor-grab",
        isDragging && "opacity-40",
        overlay && "cursor-grabbing shadow-pop",
      )}
    >
      <div className="flex items-center gap-1.5">
        <SeriesChip series={short.series} />
        {short.tag && <Chip color={short.tag === "Agent idea" ? C.blue : C.gray}>{short.tag}</Chip>}
        {short.currentJobId && short.stage === "Producing" && <Chip>{short.currentJobId}</Chip>}
        <span className="flex-1" />
        {!overlay && <RowMenu s={short} />}
      </div>
      {showImg && <Cover s={short} play={short.stage !== "Needs revision" && short.stage !== "Ready to post"} duration={short.stage === "Published" ? short.duration : null} />}
      {overlay ? (
        <b className="text-[13px] leading-snug">{short.title}</b>
      ) : (
        <Link href={`/shorts/${short.id}`} className="rounded text-[13px] font-bold leading-snug outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue2">
          {short.title}
        </Link>
      )}
      <CardBody s={short} job={job} />
      <div className="flex items-center gap-2 text-xs text-t3">
        <PlatformLogos platforms={short.platforms} />
        <span className="flex-1" />
        {short.stage !== "Scheduled" && short.stage !== "Published" && (
          <span className={cn("inline-flex items-center gap-1", due.startsWith("Overdue") && "text-red")}>
            <Icon name="clock" size={12} />
            {due}
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <Icon name="message" size={12} />
          {short.commentCount}
        </span>
        <Owners owners={short.owners} />
      </div>
    </motion.article>
  );
}

type Col = { key: string; label: string; color: string; items: Short[]; droppable: boolean };

function Column({ col, jobs, onAdd, draggable }: { col: Col; jobs: Map<string, Job>; onAdd?: () => void; draggable: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.key, disabled: !col.droppable });
  const [all, setAll] = useState(false);
  const shown = all ? col.items : col.items.slice(0, 4);
  return (
    <section ref={setNodeRef} aria-label={col.label} className={cn("flex max-h-[calc(100vh-11rem)] min-h-64 w-[300px] shrink-0 flex-col gap-2.5 rounded-card bg-s1 p-3 transition-shadow", isOver && "ring-2 ring-blue2 ring-inset")}>
      <div className="flex items-center gap-2 text-[13px]">
        <span className="inline-flex items-center gap-[7px]">
          <i className="size-2 rounded-full" style={{ background: col.color }} />
          <b>{col.label}</b>
        </span>
        <span className="text-t3">{col.items.length}</span>
        <span className="flex-1" />
        {onAdd && <IconButton icon="plus" label={`Add short to ${col.label}`} tone="plain" small onClick={onAdd} />}
      </div>
      <div className="-mr-1 flex min-h-0 flex-col gap-2.5 overflow-y-auto pr-1 [scrollbar-width:thin]">
        {shown.map((s) => (
          <ShortCard key={s.id} short={s} job={s.currentJobId ? jobs.get(s.currentJobId) : undefined} draggable={draggable} />
        ))}
        {col.items.length > 4 && (
          <button onClick={() => setAll((v) => !v)} className="shrink-0 rounded-xl py-1.5 text-[13px] text-t2 hover:bg-s2">
            {all ? "Show less" : `Show ${col.items.length - 4} more`}
          </button>
        )}
        {col.items.length === 0 && <div className="px-1 py-2 text-xs text-t3">No cards here.</div>}
      </div>
      {onAdd && (
        <button onClick={onAdd} className="flex items-center justify-center gap-1.5 rounded-xl py-2 text-[13px] text-t3 hover:bg-s2 hover:text-t1">
          <Icon name="plus" size={14} />
          Add card
        </button>
      )}
    </section>
  );
}

const pill = "inline-flex h-10 items-center gap-2 rounded-full bg-s1 px-4 text-sm font-medium outline-none hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2";

function PillSelect({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: string[]; label: string }) {
  return <Select label={label} value={value} onChange={onChange} options={options} className="h-10 bg-s1 px-4 text-sm hover:bg-s2" />;
}

const Toggle = ({ on, onClick, icon, children }: { on: boolean; onClick: () => void; icon?: IconName; children: ReactNode }) => (
  <button aria-pressed={on} onClick={onClick} className={cn(pill, on && "bg-blue/20 text-blue2")}>
    {icon && <Icon name={icon} size={15} />}
    {children}
  </button>
);

export function Pipeline() {
  const q = useShorts();
  const jobsQ = useJobs();
  const members = useMembers();
  const move = useMoveShort();
  const openModal = useUi((u) => u.openModal);
  const [view, setView] = useQueryState("view", parseAsStringLiteral(VIEWS).withDefault("board"));
  const [dialog, setDialog] = useState<Stage | null>(null);
  const [automations, setAutomations] = useState(false);
  const [active, setActive] = useState<Short | null>(null);
  const [series, setSeries] = useState("All series");
  const [owner, setOwner] = useState("All owners");
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [due, setDue] = useState(false);
  const [rev, setRev] = useState(false);
  const [group, setGroup] = useState<(typeof GROUPS)[number]>("Stage");
  const [query, setQuery] = useState("");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));

  const all = q.data?.data ?? [];
  const jobs = useMemo(() => new Map((jobsQ.data?.data ?? []).map((j) => [j.id, j])), [jobsQ.data]);
  const memberList = members.data?.data ?? [];

  const filtered = useMemo(
    () =>
      all.filter((s) => {
        if (series !== "All series" && s.series !== series) return false;
        if (owner !== "All owners") {
          const m = memberList.find((x) => x.name === owner);
          if (!m || !s.owners.includes(m.id)) return false;
        }
        if (platforms.length && !s.platforms.some((p) => platforms.includes(p))) return false;
        if (query && !s.title.toLowerCase().includes(query.toLowerCase())) return false;
        if (due && !(s.dueDate && isThisWeek(new Date(s.dueDate), { weekStartsOn: 1 }))) return false;
        if (rev && !(s.revisionNote || (s.currentJobId && (jobs.get(s.currentJobId)?.revisionNo ?? 1) > 1))) return false;
        return true;
      }),
    [all, series, owner, platforms, query, due, rev, jobs, memberList],
  );

  const seriesNames = [...new Set(all.map((s) => s.series).filter(Boolean))] as string[];
  const columns: Col[] = useMemo(() => {
    if (group === "Series") return seriesNames.map((n) => ({ key: n, label: n, color: SERIES_COLOR[n] ?? C.gray, items: filtered.filter((s) => s.series === n), droppable: false }));
    if (group === "Owner") return memberList.map((m) => ({ key: m.id, label: m.name, color: C.blue, items: filtered.filter((s) => s.owners.includes(m.id)), droppable: false }));
    return STAGES.map((st) => ({ key: st, label: st, color: STAGE_COLOR[st], items: filtered.filter((s) => s.stage === st), droppable: true }));
  }, [group, filtered, seriesNames, memberList]);

  const onStart = (e: DragStartEvent) => setActive(all.find((s) => s.id === e.active.id) ?? null);
  const onEnd = (e: DragEndEvent) => {
    setActive(null);
    const to = e.over?.id as Stage | undefined;
    const s = all.find((x) => x.id === e.active.id);
    if (!s || !to || s.stage === to || !STAGES.includes(to)) return;
    move.mutate({ id: s.id, stage: to }, { onError: (err) => toast.error(err.message) });
  };

  const count = (st: Stage) => all.filter((s) => s.stage === st).length;
  const flow: [string, IconName, string, string][] = [
    ["Script Studio", "script", `${count("Scripting")} drafts`, "/script"],
    ["Jobs", "jobs", `${[...jobs.values()].filter((j) => j.status === "running").length} rendering`, "/jobs"],
    ["Composer", "send", `${count("Ready to post")} ready`, "/composer"],
    ["Calendar", "calendar", `${count("Scheduled")} scheduled`, "/calendar"],
    ["Analytics", "chart", `${count("Published")} live`, "/analytics"],
  ];

  const subtitle = `${all.length} shorts moving from idea to published. ${view === "board" ? "Drag a card to move it, or open it to continue in the right studio." : view === "list" ? "List view groups them by stage." : "Timeline shows when each short is due."}`;

  return (
    <>
      <PageHead
        title="Content pipeline"
        subtitle={subtitle}
        actions={
          <>
            <Segmented
              label="View"
              value={view}
              onChange={(v) => void setView(v)}
              options={[
                { value: "board", label: "Board" },
                { value: "list", label: "List" },
                { value: "timeline", label: "Timeline" },
              ]}
            />
            <Button icon="zap" onClick={() => setAutomations(true)}>
              Automations
            </Button>
          </>
        }
      />

      <nav aria-label="Workflow" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {flow.map(([t, ic, s, href], i) => (
          <Link key={t} href={href} className={cn("flex items-center gap-3 rounded-2xl p-3 transition hover:bg-s2", i === 1 ? "bg-s1 ring-1 ring-blue" : "bg-s1")}>
            <span className={cn("grid size-8 place-items-center rounded-xl", i === 1 ? "bg-blue text-white" : "bg-s3 text-t2")}>
              <Icon name={ic} size={16} />
            </span>
            <span className="flex flex-1 flex-col">
              <b className="text-[13px]">{t}</b>
              <span className="text-xs text-t3">{s}</span>
            </span>
            {i < 4 && <Icon name="chevronRight" size={14} className="text-t3" />}
          </Link>
        ))}
      </nav>

      <div className="flex flex-wrap items-center gap-2">
        <PillSelect label="Series" value={series} onChange={setSeries} options={["All series", ...seriesNames]} />
        <PillSelect label="Owner" value={owner} onChange={setOwner} options={["All owners", ...memberList.map((m) => m.name)]} />
        <Popover.Root>
          <Popover.Trigger className={pill}>
            {platforms.length ? `${platforms.length} platforms` : "All platforms"}
            <Icon name="chevronDown" size={14} className="text-t3" />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content sideOffset={6} align="start" className="z-[80] w-56 dd">
              {PLATFORMS.map((p) => (
                <label key={p} className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] hover:bg-s4">
                  <Checkbox label={p} checked={platforms.includes(p)} onChange={(on) => setPlatforms(on ? [...platforms, p] : platforms.filter((x) => x !== p))} />
                  <PlatformLogos platforms={[p]} size={16} />
                  {p}
                </label>
              ))}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <Toggle on={due} onClick={() => setDue((v) => !v)}>
          Due this week
        </Toggle>
        <Toggle on={rev} onClick={() => setRev((v) => !v)} icon="undo">
          Has revisions
        </Toggle>
        <span className="flex-1" />
        {view === "board" && (
          <>
            <span className="hidden text-[13px] text-t3 md:inline">Group by</span>
            <PillSelect label="Group by" value={group} onChange={(v) => setGroup(v as (typeof GROUPS)[number])} options={[...GROUPS]} />
          </>
        )}
        <label className="relative">
          <span className="sr-only">Search cards</span>
          <Icon name="search" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-t3" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search cards" className="h-10 w-52 rounded-full bg-s1 pl-10 pr-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue2" />
        </label>
      </div>

      {q.isPending && <BoardSkeleton cols={STAGES.length} />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.isSuccess && all.length === 0 && <EmptyState icon="kanban" title="No shorts yet" hint="Start with one idea. New shorts land in the Ideas column." action={<Button variant="primary" icon="plus" onClick={() => openModal("newshort")}>New short</Button>} />}
      {q.isSuccess && all.length > 0 && filtered.length === 0 && <EmptyState icon="search" title="Nothing matches" hint="Clear a filter or change the search." />}

      {q.isSuccess && filtered.length > 0 && view === "board" && (
        <DndContext sensors={sensors} onDragStart={onStart} onDragEnd={onEnd} onDragCancel={() => setActive(null)}>
          <div className="-mx-4 -mb-10 flex gap-3.5 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:px-8">
            {columns.map((c) => (
              <Column key={c.key} col={c} jobs={jobs} draggable={group === "Stage"} onAdd={group === "Stage" ? () => setDialog(c.key as Stage) : undefined} />
            ))}
          </div>
          <DragOverlay>{active && <ShortCard short={active} overlay />}</DragOverlay>
        </DndContext>
      )}
      {q.isSuccess && filtered.length > 0 && view === "list" && <ListView shorts={filtered} jobs={jobs} onAdd={setDialog} />}
      {q.isSuccess && filtered.length > 0 && view === "timeline" && <Timeline shorts={filtered} />}

      <NewShortDialog stage={dialog} onClose={() => setDialog(null)} />
      <AutomationsDialog open={automations} onClose={() => setAutomations(false)} />
    </>
  );
}

function ListView({ shorts, jobs, onAdd }: { shorts: Short[]; jobs: Map<string, Job>; onAdd: (s: Stage) => void }) {
  const router = useRouter();
  const [more, setMore] = useState<Record<string, boolean>>({});
  const move = useMoveShort();
  return (
    <div className="overflow-x-auto rounded-card bg-s1">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-xs text-t3">
            <th className="px-4 py-3 font-medium">Short</th>
            <th className="px-2 py-3 font-medium">Stage</th>
            <th className="px-2 py-3 font-medium max-md:hidden">Platforms</th>
            <th className="px-2 py-3 font-medium">Owner</th>
            <th className="px-2 py-3 font-medium max-md:hidden">Due</th>
            <th className="px-2 py-3 font-medium max-lg:hidden">Progress</th>
            <th className="px-2 py-3 font-medium max-lg:hidden">Notes</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody>
          {STAGES.filter((st) => shorts.some((s) => s.stage === st)).map((st) => {
            const l = shorts.filter((s) => s.stage === st);
            const rows = more[st] ? l : l.slice(0, 2);
            return (
              <FragmentRows key={st}>
                <tr className="bg-s2/50">
                  <td colSpan={7} className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-2">
                      <i className="size-2 rounded-full" style={{ background: STAGE_COLOR[st] }} />
                      <b>{st}</b>
                      <span className="text-t3">{l.length}</span>
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Button size="sm" variant="quiet" icon="plus" onClick={() => onAdd(st)}>
                      Add short
                    </Button>
                  </td>
                </tr>
                {rows.map((s) => {
                  const j = s.currentJobId ? jobs.get(s.currentJobId) : undefined;
                  const p = ["Published", "Scheduled", "Ready to post"].includes(s.stage) ? 1 : (j?.progress ?? s.draftProgress ?? 0);
                  return (
                    <tr key={s.id} onClick={openOnClick(() => router.push(`/shorts/${s.id}`))} className="cursor-pointer border-t border-white/5 hover:bg-s2/40">
                      <td className="px-4 py-2.5">
                        <Link href={`/shorts/${s.id}`} className="flex items-center gap-2.5">
                          <span className="size-[30px] shrink-0 overflow-hidden rounded-md bg-s3">
                            {s.cover && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={`/media/${s.cover}.jpg`} alt="" className="size-full object-cover" />
                            )}
                          </span>
                          <span className="flex flex-col">
                            <b>{s.title}</b>
                            <span className="text-xs text-t3">
                              {s.series}
                              {s.notes ? ` · ${s.notes.slice(0, 32)}` : ""}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-2 py-2.5">
                        <Dropdown.Root>
                          <Dropdown.Trigger aria-label={`Stage of ${s.title}`} className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue2">
                            <StatusTag color={STAGE_COLOR[s.stage]}>
                              {s.stage}
                              <Icon name="chevronDown" size={11} className="opacity-70" />
                            </StatusTag>
                          </Dropdown.Trigger>
                          <Dropdown.Portal>
                            <Dropdown.Content sideOffset={4} className="z-[80] dd">
                              {STAGES.map((st2) => (
                                <Dropdown.Item key={st2} onSelect={() => move.mutate({ id: s.id, stage: st2 }, { onError: (e) => toast.error(e.message) })} className="mi">
                                  <i className="size-2 rounded-full" style={{ background: STAGE_COLOR[st2] }} /> {st2}
                                </Dropdown.Item>
                              ))}
                            </Dropdown.Content>
                          </Dropdown.Portal>
                        </Dropdown.Root>
                      </td>
                      <td className="px-2 py-2.5 max-md:hidden">
                        <PlatformLogos platforms={s.platforms} />
                      </td>
                      <td className="px-2 py-2.5">
                        <Owners owners={s.owners} size={22} />
                      </td>
                      <td className="px-2 py-2.5 max-md:hidden">{dueText(s)}</td>
                      <td className="px-2 py-2.5 max-lg:hidden">
                        <div className="flex w-[120px] items-center gap-2">
                          <ProgressBar value={p} color="#fff" height={4} />
                          <span className="text-xs">{Math.round(p * 100)}%</span>
                        </div>
                      </td>
                      <td className="px-2 py-2.5 max-lg:hidden">
                        <span className="inline-flex items-center gap-1 text-xs text-t3">
                          <Icon name="message" size={12} />
                          {s.commentCount}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <RowMenu s={s} />
                      </td>
                    </tr>
                  );
                })}
                {l.length > 2 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-1">
                      <button onClick={() => setMore((m) => ({ ...m, [st]: !m[st] }))} className="rounded-lg px-2 py-1 text-[13px] text-t2 hover:bg-s2">
                        {more[st] ? "Show less" : `Show ${l.length - 2} more`}
                      </button>
                    </td>
                  </tr>
                )}
              </FragmentRows>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function FragmentRows({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

function Timeline({ shorts }: { shorts: Short[] }) {
  const base = startOfDay(new Date());
  const days = Array.from({ length: 21 }, (_, i) => new Date(base.getTime() + (i - 6) * 86_400_000));
  const rows = shorts.filter((s) => s.dueDate).sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
  const idx = (iso: string) => Math.round((startOfDay(new Date(iso)).getTime() - days[0].getTime()) / 86_400_000);
  return (
    <div className="overflow-x-auto rounded-card bg-s1 p-3">
      <div className="grid min-w-[900px] gap-y-1.5" style={{ gridTemplateColumns: "200px repeat(21, minmax(28px, 1fr))" }}>
        <span />
        {days.map((d) => (
          <span key={d.toISOString()} className={cn("flex flex-col items-center text-[11px] text-t3", isToday(d) && "text-blue2")}>
            {format(d, "EEEEE")}
            <b className="text-[13px]">{format(d, "d")}</b>
          </span>
        ))}
        {rows.map((s) => {
          const end = Math.min(20, Math.max(0, idx(s.dueDate!)));
          const start = Math.max(0, end - (s.stage === "Ideas" ? 1 : 3));
          return (
            <FragmentRows key={s.id}>
              <Link href={`/shorts/${s.id}`} className="flex items-center gap-2 truncate pr-2 text-[13px] hover:underline">
                <span className="size-[22px] shrink-0 overflow-hidden rounded-md bg-s3">
                  {s.cover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/media/${s.cover}.jpg`} alt="" className="size-full object-cover" />
                  )}
                </span>
                <span className="truncate">{s.title}</span>
              </Link>
              <div
                className="flex h-7 items-center rounded-lg px-2 text-[11px] font-medium"
                style={{ gridColumn: `${start + 2} / ${end + 3}`, background: `color-mix(in srgb, ${STAGE_COLOR[s.stage]} 25%, transparent)`, color: STAGE_COLOR[s.stage] }}
              >
                {s.stage}
              </div>
            </FragmentRows>
          );
        })}
      </div>
    </div>
  );
}
