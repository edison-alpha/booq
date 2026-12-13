"use client";

import Link from "next/link";
import { parseAsString, useQueryState } from "nuqs";
import { useProjects, useTasks } from "@/lib/api/projects";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { PageHead } from "@/components/layout/page-head";
import { TaskListSkeleton } from "@/modules/Projects/components/skeletons";
import { TaskList } from "@/modules/Projects/components/task-list";
import { TaskPanel } from "@/modules/Projects/components/task-panel";
import { GROUPS } from "@/modules/Projects/utils/meta";

/** Everything assigned to the signed-in person, grouped by status. */
export function Tasks() {
  const q = useTasks({ mine: true });
  const projects = useProjects();
  const statusesOf = (pid: string) => projects.data?.data.find((p) => p.id === pid)?.statuses ?? [];
  const [open, setOpen] = useQueryState("task", parseAsString);
  const list = q.data?.data ?? [];
  const pending = list.filter((t) => t.status !== "done").length;
  return (
    <>
      <PageHead
        title="My tasks"
        subtitle={q.isSuccess ? `${pending} open, assigned to you.` : "Tasks assigned to you."}
      />
      {q.isPending && <TaskListSkeleton groups={2} />}
      {q.isError && (
        <ErrorState
          message={q.error.message}
          onRetry={() => void q.refetch()}
        />
      )}
      {q.isSuccess && list.length === 0 && (
        <EmptyState
          icon="jobs"
          title="Nothing is assigned to you"
          hint="Tasks appear here when someone assigns them to you in a project."
          action={
            <Link
              href="/projects"
              className="text-[13px] font-semibold underline underline-offset-2"
            >
              Go to projects
            </Link>
          }
        />
      )}
      {GROUPS.map((s) => {
        const rows = list.filter((t) => t.statusGroup === s.value);
        if (!rows.length) return null;
        return (
          <section
            key={s.value}
            aria-label={s.label}
            className="flex flex-col gap-2"
          >
            <h2 className="px-1 text-[13px] font-semibold text-t2">
              {s.label} <span className="font-normal text-t3">{rows.length}</span>
            </h2>
            <TaskList
              groups={[{ key: s.value, name: s.label, color: "#9ca3af", tasks: rows }]}
              onOpen={(t) => void setOpen(t)}
              showProject
              statuses={statusesOf}
            />
          </section>
        );
      })}
      <TaskPanel
        id={open}
        onClose={() => void setOpen(null)}
      />
    </>
  );
}
