"use client";

import { useDroppable } from "@dnd-kit/core";
import { format, isToday } from "date-fns";
import { type Post } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { PostChip } from "@/modules/Calendar/shared/post-chip";

export function WeekColumn({ day, posts }: { day: Date; posts: Post[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: format(day, "yyyy-MM-dd") });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "relative border-l border-white/5",
        isToday(day) && "bg-blue/5",
        isOver && "bg-blue/15",
      )}
      style={{ height: 14 * 44 }}
    >
      {posts.map((p) => {
        const d = new Date(p.scheduledAt);
        const top = (d.getHours() - 8 + d.getMinutes() / 60) * 44;
        if (top < 0 || top > 14 * 44 - 20) return null;
        return (
          <div
            key={p.id}
            className="absolute inset-x-0.5"
            style={{ top }}
          >
            <PostChip post={p} />
          </div>
        );
      })}
    </div>
  );
}
