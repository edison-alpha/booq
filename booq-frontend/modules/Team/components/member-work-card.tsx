"use client";

import Link from "next/link";
import { Card } from "@/components/card/card";
import type { Task } from "@/lib/api/types";
import { PriorityFlag, StatusPill } from "@/modules/Projects/components/badges";
import { dueLabel } from "@/modules/Projects/utils/meta";
import { cn } from "@/lib/cn";

/** The open tasks a person is assigned to. Each row opens the task. */
export function MemberWorkCard({ tasks, total }: { tasks: Task[]; total: number }) {
  return (
    <Card flush>
      <h2 className="p-4 pb-3 font-bold">
        Open tasks{total > tasks.length ? ` (showing ${tasks.length} of ${total})` : ""}
      </h2>
      {tasks.length ? (
        <ul>
          {tasks.map((t) => {
            const due = dueLabel(t);
            return (
              <li
                key={t.id}
                className="border-t border-white/5"
              >
                <Link
                  href={`/projects/${t.projectDisplayId}/${t.displayId}`}
                  className="flex items-center gap-3 px-4 py-2.5 text-[13px] outline-none hover:bg-s2/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue2"
                >
                  <span className="shrink-0 text-[11.5px] text-t3">{t.displayId}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{t.title}</span>
                  <span className="hidden shrink-0 text-xs text-t3 md:inline">{t.projectName}</span>
                  <StatusPill
                    name={t.statusName}
                    color={t.statusColor}
                    icon={t.statusIcon}
                    group={t.statusGroup}
                  />
                  <PriorityFlag priority={t.priority} />
                  {due && (
                    <span
                      className={cn(
                        "w-16 shrink-0 text-right text-xs text-t3",
                        due.late && "text-red",
                      )}
                    >
                      {due.text}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <span className="px-4 pb-4 text-[13px] text-t3">Nothing assigned to them right now.</span>
      )}
    </Card>
  );
}
