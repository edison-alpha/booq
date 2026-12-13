"use client";

import { useDroppable } from "@dnd-kit/core";
import { format, isSameMonth, isToday } from "date-fns";
import type { CalendarEvent, Post } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { EventChip } from "@/modules/Calendar/shared/event-chip";
import { PostChip } from "@/modules/Calendar/shared/post-chip";

export function DayCell({
  day,
  month,
  posts,
  events = [],
  onOpenEvent,
  google = 0,
  selected,
  onSelect,
}: {
  day: Date;
  month: Date;
  posts: Post[];
  events?: CalendarEvent[];
  onOpenEvent?: (e: CalendarEvent) => void;
  google?: number;
  selected: boolean;
  onSelect: () => void;
}) {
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
      <span
        className={cn(
          "grid size-6 place-items-center self-start rounded-full text-xs",
          isToday(day) ? "bg-blue font-bold text-white" : "text-t2",
        )}
      >
        {format(day, "d")}
      </span>
      {events.slice(0, 3).map((e) => (
        <EventChip
          key={e.id}
          event={e}
          onOpen={(x) => onOpenEvent?.(x)}
        />
      ))}
      {posts.slice(0, Math.max(0, 3 - events.length)).map((p) => (
        <PostChip
          key={p.id}
          post={p}
          compact
        />
      ))}
      {posts.length + events.length > 3 && (
        <span className="text-[11px] text-t3">+{posts.length + events.length - 3} more</span>
      )}
      {google > 0 && <span className="mt-auto text-[11px] text-t3">{google} on Google</span>}
    </div>
  );
}
