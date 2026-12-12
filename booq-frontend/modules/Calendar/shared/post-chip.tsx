"use client";

import { useDraggable } from "@dnd-kit/core";
import { type Post } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { timeOf } from "@/modules/Calendar/utils/helpers";
import { POST_STATUS } from "@/modules/Calendar/utils/constant";

export function PostChip({ post, compact }: { post: Post; compact?: boolean }) {
  const draggable = post.status !== "published";
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: post.id,
    disabled: !draggable,
  });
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
      <PlatformLogos
        platforms={[post.platform]}
        size={12}
      />
      <span className="truncate">
        {timeOf(post)}{" "}
        {compact ? post.title.slice(0, 9) + (post.title.length > 9 ? "…" : "") : post.title}
      </span>
    </button>
  );
}
