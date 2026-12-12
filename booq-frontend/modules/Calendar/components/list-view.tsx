"use client";

import { format, isToday } from "date-fns";
import { useMemo } from "react";
import { type Post } from "@/lib/api/types";
import { StatusPill } from "@/components/status-badge/status-pill";
import { EmptyState } from "@/components/empty/empty-state";
import { PostRow } from "@/modules/Calendar/shared/post-row";

export function ListView({
  posts,
  onAction,
}: {
  posts: Post[];
  onAction: (id: string, a: "approve" | "retry" | "delete") => void;
}) {
  const groups = useMemo(() => {
    const map = new Map<string, Post[]>();
    for (const p of [...posts].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))) {
      const k = format(new Date(p.scheduledAt), "yyyy-MM-dd");
      map.set(k, [...(map.get(k) ?? []), p]);
    }
    return [...map.entries()];
  }, [posts]);
  if (!groups.length)
    return (
      <EmptyState
        icon="calendar"
        title="No posts yet"
        hint="Schedule a short from Composer and it shows up here."
      />
    );
  return (
    <div className="flex flex-col">
      {groups.map(([day, list]) => (
        <section
          key={day}
          aria-label={day}
        >
          <div className="flex items-center gap-2 bg-s2/60 px-4 py-2 text-[13px]">
            <b className="capitalize">{format(new Date(day), "EEEE, d MMM")}</b>
            {isToday(new Date(day)) && <StatusPill tone="blue">Today</StatusPill>}
            <span className="flex-1" />
            <span className="text-xs text-t3">{list.length} post</span>
          </div>
          <ul className="flex flex-col gap-2 p-3">
            {list.map((p) => (
              <PostRow
                key={p.id}
                post={p}
                onAction={(a) => onAction(p.id, a)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
