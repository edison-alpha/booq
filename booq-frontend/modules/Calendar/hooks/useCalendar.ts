import { PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import {
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  setHours,
  setMinutes,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useGoogleEvents } from "@/lib/api/connect";
import { useEvents } from "@/lib/api/events";
import { usePostAction, usePosts, useUpdatePost } from "@/lib/api/hooks";
import type { CalendarEvent, Platform, Post } from "@/lib/api/types";
import { VIEWS, WEEK } from "@/modules/Calendar/utils/constant";

const ACTION_MESSAGE = {
  approve: "Post approved.",
  retry: "Post rescheduled.",
  delete: "Post deleted.",
} as const;

/** Posts for the calendar with view, date cursor, platform filter, post actions and drag-to-reschedule. */
export function useCalendar() {
  const query = usePosts();
  const update = useUpdatePost();
  const action = usePostAction();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const [view, setView] = useQueryState("view", parseAsStringLiteral(VIEWS).withDefault("month"));
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(() => new Date());
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [dragging, setDragging] = useState<Post | null>(null);
  const range = {
    from: startOfWeek(startOfMonth(cursor), WEEK),
    to: endOfWeek(endOfMonth(cursor), WEEK),
  };
  const google = useGoogleEvents(
    new Date(range.from.getFullYear(), range.from.getMonth(), range.from.getDate()),
    new Date(range.to.getFullYear(), range.to.getMonth(), range.to.getDate() + 1),
  );
  const events = useEvents(
    new Date(range.from.getFullYear(), range.from.getMonth(), range.from.getDate()),
    new Date(range.to.getFullYear(), range.to.getMonth(), range.to.getDate() + 1),
  );
  const eventsOn = (day: Date) =>
    (events.data?.data ?? [])
      .filter((e) => isSameDay(new Date(e.startsAt), day))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const [editing, setEditing] = useState<{ event: CalendarEvent | null } | null>(null);
  const googleOn = (day: Date) =>
    (google.data?.events ?? []).filter((e) => isSameDay(new Date(e.start), day));

  const posts = useMemo(
    () =>
      (query.data?.data ?? []).filter((p) => !platforms.length || platforms.includes(p.platform)),
    [query.data, platforms],
  );

  const postsOn = (day: Date) =>
    posts
      .filter((p) => isSameDay(new Date(p.scheduledAt), day))
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

  const runAction = (id: string, kind: keyof typeof ACTION_MESSAGE) =>
    action.mutate(
      { id, action: kind },
      {
        onSuccess: () => toast.success(ACTION_MESSAGE[kind]),
        onError: (e) => toast.error(e.message),
      },
    );

  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    const post = posts.find((p) => p.id === e.active.id);
    if (!e.over || !post) return;
    const [y, m, d] = String(e.over.id).split("-").map(Number);
    const from = new Date(post.scheduledAt);
    if (from.getFullYear() === y && from.getMonth() === m - 1 && from.getDate() === d) return;
    const next = setMinutes(setHours(new Date(y, m - 1, d), from.getHours()), from.getMinutes());
    update.mutate(
      { id: post.id, scheduledAt: next.toISOString() },
      {
        onSuccess: () => toast.success(`Moved to ${format(next, "d MMM")}.`),
        onError: (err) => toast.error(err.message),
      },
    );
  };

  const label =
    view === "week"
      ? `${format(startOfWeek(cursor, WEEK), "d MMM")} – ${format(endOfWeek(cursor, WEEK), "d MMM yyyy")}`
      : format(cursor, "MMMM yyyy");

  return {
    query,
    posts,
    postsOn,
    google,
    googleOn,
    events,
    eventsOn,
    editing,
    openEvent: (event: CalendarEvent | null) => setEditing({ event }),
    closeEvent: () => setEditing(null),
    failed: posts.filter((p) => p.status === "failed"),
    view,
    setView: (v: typeof view) => void setView(v),
    cursor,
    selected,
    setSelected,
    label,
    platforms,
    togglePlatform: (p: Platform) =>
      setPlatforms((f) => (f.includes(p) ? f.filter((x) => x !== p) : [...f, p])),
    goToday: () => {
      setCursor(new Date());
      setSelected(new Date());
    },
    step: (dir: 1 | -1) =>
      setCursor((c) => (view === "week" ? addWeeks(c, dir) : addMonths(c, dir))),
    monthDays: eachDayOfInterval({
      start: startOfWeek(startOfMonth(cursor), WEEK),
      end: endOfWeek(endOfMonth(cursor), WEEK),
    }),
    weekDays: eachDayOfInterval({ start: startOfWeek(cursor, WEEK), end: endOfWeek(cursor, WEEK) }),
    runAction,
    sensors,
    dragging,
    startDrag: (id: string | number) => setDragging(posts.find((p) => p.id === id) ?? null),
    cancelDrag: () => setDragging(null),
    onDragEnd,
  };
}

export type CalendarState = ReturnType<typeof useCalendar>;
