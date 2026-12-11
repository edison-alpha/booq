"use client";

import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import {
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  setHours,
  setMinutes,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { usePostAction, usePosts, useUpdatePost } from "@/lib/api/hooks";
import { PLATFORMS, type Platform, type Post, type PostStatus } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button, IconButton } from "@/components/ui/button";
import { Icon, PlatformLogos } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/overlay";
import { Card, PageHead, Skeleton, StatusPill } from "@/components/ui/primitives";
import { EmptyState, ErrorState } from "@/components/ui/states";

const VIEWS = ["month", "week", "list"] as const;
const WEEK = { weekStartsOn: 1 } as const;

export const POST_STATUS: Record<PostStatus, { label: string; tone: "blue" | "green" | "amber" | "red" | "gray"; bar: string }> = {
  scheduled: { label: "Scheduled", tone: "blue", bar: "bg-blue/20 text-blue2" },
  published: { label: "Published", tone: "green", bar: "bg-green/20 text-green" },
  needs_approval: { label: "Needs approval", tone: "amber", bar: "bg-amber/20 text-amber" },
  failed: { label: "Failed", tone: "red", bar: "bg-red/20 text-red" },
  canceled: { label: "Canceled", tone: "gray", bar: "bg-s3 text-t2" },
};

const timeOf = (p: Post) => format(new Date(p.scheduledAt), "HH:mm");

function PostChip({ post, compact }: { post: Post; compact?: boolean }) {
  const draggable = post.status !== "published";
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: post.id, disabled: !draggable });
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...(draggable ? { ...attributes, ...listeners } : {})}
      title={`${post.platform} · ${timeOf(post)} · ${post.title}`}
      className={cn(
        "flex w-full touch-none items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-blue2",
        POST_STATUS[post.status].bar,
        isDragging && "opacity-30",
        draggable ? "cursor-grab" : "cursor-pointer",
      )}
    >
      <PlatformLogos platforms={[post.platform]} size={12} />
      <span className="truncate">
        {timeOf(post)} {compact ? post.title.slice(0, 9) + (post.title.length > 9 ? "…" : "") : post.title}
      </span>
    </button>
  );
}

function DayCell({ day, month, posts, selected, onSelect }: { day: Date; month: Date; posts: Post[]; selected: boolean; onSelect: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: format(day, "yyyy-MM-dd") });
  const outside = !isSameMonth(day, month);
  return (
    <div
      ref={setNodeRef}
      onClick={onSelect}
      role="gridcell"
      aria-selected={selected}
      className={cn(
        "flex min-h-24 cursor-pointer flex-col gap-1 border-b border-r border-white/5 p-1.5 transition-colors",
        outside && "opacity-40",
        selected && "bg-blue/10",
        isOver && "bg-blue/20",
      )}
    >
      <span className={cn("grid size-6 place-items-center self-start rounded-full text-xs", isToday(day) ? "bg-blue font-bold text-white" : "text-t2")}>{format(day, "d")}</span>
      {posts.slice(0, 3).map((p) => (
        <PostChip key={p.id} post={p} compact />
      ))}
      {posts.length > 3 && <span className="text-[11px] text-t3">+{posts.length - 3} more</span>}
    </div>
  );
}

function WeekColumn({ day, posts }: { day: Date; posts: Post[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: format(day, "yyyy-MM-dd") });
  return (
    <div ref={setNodeRef} className={cn("relative border-l border-white/5", isToday(day) && "bg-blue/5", isOver && "bg-blue/15")} style={{ height: 14 * 44 }}>
      {posts.map((p) => {
        const d = new Date(p.scheduledAt);
        const top = (d.getHours() - 8 + d.getMinutes() / 60) * 44;
        if (top < 0 || top > 14 * 44 - 20) return null;
        return (
          <div key={p.id} className="absolute inset-x-0.5" style={{ top }}>
            <PostChip post={p} />
          </div>
        );
      })}
    </div>
  );
}

export function PostRow({ post, onAction }: { post: Post; onAction: (a: "approve" | "retry" | "delete") => void }) {
  const s = POST_STATUS[post.status];
  return (
    <li className="flex flex-col gap-2.5 rounded-[14px] bg-s2 p-3.5">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5">
          <PlatformLogos platforms={[post.platform]} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="break-words text-[13px] leading-snug">{post.title}</b>
          <span className="text-xs text-t3">
            {format(new Date(post.scheduledAt), "MMM d, HH:mm")}
            {post.note ? ` · ${post.note}` : ""}
          </span>
        </div>
      </div>
      <div className="flex min-w-0 items-center gap-1.5">
        <StatusPill tone={s.tone} compact>{s.label}</StatusPill>
        <span className="flex-1" />
        {post.status === "needs_approval" && (
          <Button size="sm" variant="primary" icon="check" className="h-6 gap-1 px-2.5 text-[11px]" onClick={() => onAction("approve")}>
            Approve
          </Button>
        )}
        {post.status === "failed" && (
          <Button size="sm" icon="refresh" className="h-6 gap-1 px-2.5 text-[11px]" onClick={() => onAction("retry")}>
            Retry
          </Button>
        )}
        {post.status !== "published" && <IconButton icon="trash" label={`Delete post ${post.title}`} small tone="plain" onClick={() => onAction("delete")} />}
      </div>
    </li>
  );
}

export function CalendarView() {
  const [view, setView] = useQueryState("view", parseAsStringLiteral(VIEWS).withDefault("month"));
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(() => new Date());
  const [filter, setFilter] = useState<Platform[]>([]);
  const [dragging, setDragging] = useState<Post | null>(null);
  const q = usePosts();
  const update = useUpdatePost();
  const action = usePostAction();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const posts = useMemo(() => (q.data?.data ?? []).filter((p) => !filter.length || filter.includes(p.platform)), [q.data, filter]);
  const byDay = (d: Date) => posts.filter((p) => isSameDay(new Date(p.scheduledAt), d)).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

  const step = (dir: 1 | -1) => setCursor((c) => (view === "week" ? addWeeks(c, dir) : addMonths(c, dir)));
  const label = view === "week" ? `${format(startOfWeek(cursor, WEEK), "d MMM")} – ${format(endOfWeek(cursor, WEEK), "d MMM yyyy")}` : format(cursor, "MMMM yyyy");

  const run = (id: string, a: "approve" | "retry" | "delete") =>
    action.mutate({ id, action: a }, {
      onSuccess: () => toast.success(a === "approve" ? "Post approved." : a === "retry" ? "Post rescheduled." : "Post deleted."),
      onError: (e) => toast.error(e.message),
    });

  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    if (!e.over) return;
    const post = posts.find((p) => p.id === e.active.id);
    if (!post) return;
    const [y, m, d] = String(e.over.id).split("-").map(Number);
    const from = new Date(post.scheduledAt);
    if (from.getFullYear() === y && from.getMonth() === m - 1 && from.getDate() === d) return;
    const next = setMinutes(setHours(new Date(y, m - 1, d), from.getHours()), from.getMinutes());
    update.mutate({ id: post.id, scheduledAt: next.toISOString() }, { onSuccess: () => toast.success(`Moved to ${format(next, "d MMM")}.`), onError: (err) => toast.error(err.message) });
  };

  const failed = posts.filter((p) => p.status === "failed");
  const dayPosts = byDay(selected);

  const monthDays = eachDayOfInterval({ start: startOfWeek(startOfMonth(cursor), WEEK), end: endOfWeek(endOfMonth(cursor), WEEK) });
  const weekDays = eachDayOfInterval({ start: startOfWeek(cursor, WEEK), end: endOfWeek(cursor, WEEK) });

  return (
    <>
      <PageHead
        title="Calendar"
        subtitle="All scheduled and published posts. Drag a post to another day to reschedule it."
        actions={
          <Link href="/composer">
            <Button variant="primary" icon="plus">
              New post
            </Button>
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => { setCursor(new Date()); setSelected(new Date()); }}>
          Today
        </Button>
        <IconButton icon="chevronLeft" label="Previous" small onClick={() => step(-1)} />
        <IconButton icon="chevronRight" label="Next" small onClick={() => step(1)} />
        <b className="min-w-40 text-lg capitalize">{label}</b>
        <span className="flex-1" />
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter platform">
          {PLATFORMS.map((p) => (
            <button
              key={p}
              aria-pressed={filter.includes(p)}
              onClick={() => setFilter((f) => (f.includes(p) ? f.filter((x) => x !== p) : [...f, p]))}
              className={cn("grid size-8 place-items-center rounded-full transition", filter.includes(p) ? "bg-blue/25 ring-1 ring-blue2" : "bg-s2 hover:bg-s3")}
              aria-label={p}
            >
              <PlatformLogos platforms={[p]} size={16} />
            </button>
          ))}
        </div>
        <Segmented
          label="View"
          value={view}
          onChange={(v) => void setView(v)}
          options={[
            { value: "month", label: "Month" },
            { value: "week", label: "Week" },
            { value: "list", label: "List" },
          ]}
        />
      </div>

      {q.isPending ? (
        <Skeleton className="h-[520px]" />
      ) : q.isError ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : (
        <DndContext sensors={sensors} onDragStart={(e) => setDragging(posts.find((p) => p.id === e.active.id) ?? null)} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
          <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
            <Card flush className="overflow-hidden">
              {view === "month" && (
                <div role="grid" aria-label={label}>
                  <div className="grid grid-cols-7 border-b border-white/5 text-center text-xs text-t3">
                    {weekDays.map((d) => (
                      <div key={d.toISOString()} className="py-2" role="columnheader">
                        {format(d, "EEE")}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7">
                    {monthDays.map((d) => (
                      <DayCell key={d.toISOString()} day={d} month={cursor} posts={byDay(d)} selected={isSameDay(d, selected)} onSelect={() => setSelected(d)} />
                    ))}
                  </div>
                </div>
              )}
              {view === "week" && (
                <div className="grid grid-cols-[48px_repeat(7,1fr)]">
                  <span />
                  {weekDays.map((d) => (
                    <button key={d.toISOString()} onClick={() => setSelected(d)} className={cn("py-2 text-center text-xs", isToday(d) ? "font-bold text-blue2" : "text-t2")}>
                      {format(d, "EEE d")}
                    </button>
                  ))}
                  <div className="flex flex-col text-right text-[11px] text-t3">
                    {Array.from({ length: 14 }, (_, i) => (
                      <span key={i} className="h-11 pr-2">{String(8 + i).padStart(2, "0")}:00</span>
                    ))}
                  </div>
                  {weekDays.map((d) => (
                    <WeekColumn key={d.toISOString()} day={d} posts={byDay(d)} />
                  ))}
                </div>
              )}
              {view === "list" && <ListView posts={posts} onAction={run} />}
            </Card>

            <div className="flex flex-col gap-4">
              {view !== "list" && (
                <Card>
                  <b className="capitalize">{format(selected, "EEEE, d MMMM")}</b>
                  {dayPosts.length === 0 ? (
                    <>
                      <span className="text-[13px] text-t3">No posts on this day.</span>
                      <Link href="/composer">
                        <Button size="sm" icon="plus">
                          Schedule a post
                        </Button>
                      </Link>
                    </>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {dayPosts.map((p) => (
                        <PostRow key={p.id} post={p} onAction={(a) => run(p.id, a)} />
                      ))}
                    </ul>
                  )}
                </Card>
              )}
              {failed.length > 0 && (
                <Card className="border border-red/30">
                  <b>
                    {failed.length} failed {failed.length === 1 ? "post" : "posts"}
                  </b>
                  <span className="text-[13px] text-t2">{[...new Set(failed.map((p) => p.platform))].join(" and ")} need attention.</span>
                  <Link href="/accounts">
                    <Button size="sm" icon="link">
                      Open Accounts
                    </Button>
                  </Link>
                </Card>
              )}
              <Card>
                <b>This month</b>
                {(Object.keys(POST_STATUS) as PostStatus[]).map((s) => (
                  <div key={s} className="flex items-center text-[13px]">
                    <span className="flex-1 text-t2">{POST_STATUS[s].label}</span>
                    <b>{posts.filter((p) => p.status === s && isSameMonth(new Date(p.scheduledAt), cursor)).length}</b>
                  </div>
                ))}
              </Card>
            </div>
          </div>
          <DragOverlay>{dragging && <PostChip post={dragging} />}</DragOverlay>
        </DndContext>
      )}
    </>
  );
}

function ListView({ posts, onAction }: { posts: Post[]; onAction: (id: string, a: "approve" | "retry" | "delete") => void }) {
  const groups = useMemo(() => {
    const map = new Map<string, Post[]>();
    for (const p of [...posts].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))) {
      const k = format(new Date(p.scheduledAt), "yyyy-MM-dd");
      map.set(k, [...(map.get(k) ?? []), p]);
    }
    return [...map.entries()];
  }, [posts]);
  if (!groups.length) return <EmptyState icon="calendar" title="No posts yet" hint="Schedule a short from Composer and it shows up here." />;
  return (
    <div className="flex flex-col">
      {groups.map(([day, list]) => (
        <section key={day} aria-label={day}>
          <div className="flex items-center gap-2 bg-s2/60 px-4 py-2 text-[13px]">
            <b className="capitalize">{format(new Date(day), "EEEE, d MMM")}</b>
            {isToday(new Date(day)) && <StatusPill tone="blue">Today</StatusPill>}
            <span className="flex-1" />
            <span className="text-xs text-t3">{list.length} post</span>
          </div>
          <ul className="flex flex-col gap-2 p-3">
            {list.map((p) => (
              <PostRow key={p.id} post={p} onAction={(a) => onAction(p.id, a)} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

