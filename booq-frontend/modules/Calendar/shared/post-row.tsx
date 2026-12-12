"use client";

import { format } from "date-fns";
import { type Post } from "@/lib/api/types";
import { Button, IconButton } from "@/components/button/button";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { StatusPill } from "@/components/status-badge/status-pill";
import { POST_STATUS } from "@/modules/Calendar/utils/constant";

export function PostRow({
  post,
  onAction,
}: {
  post: Post;
  onAction: (a: "approve" | "retry" | "delete") => void;
}) {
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
        <StatusPill
          tone={s.tone}
          compact
        >
          {s.label}
        </StatusPill>
        <span className="flex-1" />
        {post.status === "needs_approval" && (
          <Button
            size="sm"
            variant="primary"
            icon="check"
            className="h-6 gap-1 px-2.5 text-[11px]"
            onClick={() => onAction("approve")}
          >
            Approve
          </Button>
        )}
        {post.status === "failed" && (
          <Button
            size="sm"
            icon="refresh"
            className="h-6 gap-1 px-2.5 text-[11px]"
            onClick={() => onAction("retry")}
          >
            Retry
          </Button>
        )}
        {post.status !== "published" && (
          <IconButton
            icon="trash"
            label={`Delete post ${post.title}`}
            small
            tone="plain"
            onClick={() => onAction("delete")}
          />
        )}
      </div>
    </li>
  );
}
