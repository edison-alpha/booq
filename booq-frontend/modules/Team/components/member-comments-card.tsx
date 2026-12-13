"use client";

import Link from "next/link";
import { Card } from "@/components/card/card";
import type { MemberComment } from "@/lib/api/types";
import { ago } from "@/modules/Team/utils/helpers";

/** The latest comments a person wrote, each linking to its task. */
export function MemberCommentsCard({
  comments,
  total,
}: {
  comments: MemberComment[];
  total: number;
}) {
  return (
    <Card flush>
      <h2 className="p-4 pb-3 font-bold">
        Recent comments{total > comments.length ? ` (${comments.length} of ${total})` : ""}
      </h2>
      {comments.length ? (
        <ul>
          {comments.map((c) => (
            <li
              key={c.id}
              className="border-t border-white/5"
            >
              <Link
                href={`/projects/${c.projectDisplayId}/${c.taskDisplayId}`}
                className="flex flex-col gap-1 px-4 py-3 text-[13px] outline-none hover:bg-s2/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue2"
              >
                <span className="flex items-center gap-2 text-xs text-t3">
                  <span>{c.taskDisplayId}</span>
                  <span className="min-w-0 flex-1 truncate">{c.taskTitle}</span>
                  <span className="shrink-0">{ago(c.at)}</span>
                </span>
                <span className="line-clamp-3 whitespace-pre-wrap text-t1">{c.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <span className="px-4 pb-4 text-[13px] text-t3">No comments yet.</span>
      )}
    </Card>
  );
}
