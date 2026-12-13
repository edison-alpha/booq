"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useProjectActions, useProjects } from "@/lib/api/projects";
import { Tabs } from "@/components/tabs/tabs";
import { DropdownMenu } from "@/components/dropdown/dropdown-menu";
import { ConfirmDialog } from "@/components/modal/confirm-dialog";
import type { Project } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { PageHead } from "@/components/layout/page-head";
import { Skeleton } from "@/components/loading/skeleton";
import { ProgressBar } from "@/components/progress/progress-bar";
import { ProjectModal } from "@/modules/Projects/components/project-modal";

export function Projects() {
  const q = useProjects();
  const [creating, setCreating] = useState(false);
  const { update, remove } = useProjectActions();
  const [tab, setTab] = useState<"active" | "archived">("active");
  const [editing, setEditing] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const all = q.data?.data ?? [];
  const archivedCount = all.filter((p) => p.status === "archived").length;
  const active = all.filter((p) => p.status === tab);
  return (
    <>
      <PageHead
        title="Projects"
        subtitle="Every piece of work with its tasks, files and conversation in one place."
        actions={
          <Button
            variant="primary"
            icon="plus"
            onClick={() => setCreating(true)}
          >
            New project
          </Button>
        }
      />
      <Tabs
        label="Project state"
        value={tab}
        onChange={setTab}
        items={[
          { value: "active", label: "Active", count: all.length - archivedCount },
          { value: "archived", label: "Archived", count: archivedCount },
        ]}
      />
      {q.isPending && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton
              key={i}
              className="h-36"
            />
          ))}
        </div>
      )}
      {q.isError && (
        <ErrorState
          message={q.error.message}
          onRetry={() => void q.refetch()}
        />
      )}
      {q.isSuccess && active.length === 0 && tab === "archived" && (
        <EmptyState
          icon="folder"
          title="Nothing is archived"
          hint="Archive a project from its options menu to move it out of the way. It shows up here and can be restored."
        />
      )}
      {q.isSuccess && active.length === 0 && tab === "active" && (
        <EmptyState
          icon="folder"
          title="No projects yet"
          hint="Create a project, then add tasks and attach the files the team works on."
          action={
            <Button
              variant="primary"
              icon="plus"
              onClick={() => setCreating(true)}
            >
              New project
            </Button>
          }
        />
      )}
      {active.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {active.map((p) => (
            <div
              key={p.id}
              className="group relative"
            >
              <Link
                href={`/projects/${p.displayId}`}
                className="flex h-full flex-col gap-3 rounded-3xl bg-s1 p-5 outline-none transition hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="size-3 shrink-0 rounded-full"
                    style={{ background: p.color }}
                  />
                  <b className="min-w-0 flex-1 truncate text-[15px]">{p.name}</b>
                  <span className="mr-8 text-xs text-t3">{p.displayId}</span>
                </div>
                <p className="line-clamp-2 min-h-9 text-[13px] text-t2">
                  {p.description || "No description."}
                </p>
                <ProgressBar
                  value={p.tasks ? p.done / p.tasks : 0}
                  color={p.color}
                />
                <span className="text-xs text-t3">
                  {p.tasks === 0 ? "No tasks yet" : `${p.done} of ${p.tasks} tasks done`}
                </span>
              </Link>
              <div className="absolute right-3 top-3">
                <DropdownMenu
                  align="end"
                  trigger={
                    <button
                      type="button"
                      aria-label={`Options for ${p.name}`}
                      className="grid size-8 place-items-center rounded-lg text-t3 outline-none hover:bg-s3 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2"
                    >
                      <span aria-hidden="true">···</span>
                    </button>
                  }
                  items={[
                    { icon: "settings", label: "Edit project", onSelect: () => setEditing(p) },
                    {
                      icon: "folder",
                      label: p.status === "archived" ? "Restore" : "Archive",
                      onSelect: () =>
                        update.mutate(
                          { id: p.id, status: p.status === "archived" ? "active" : "archived" },
                          {
                            onSuccess: () =>
                              toast.success(
                                p.status === "archived" ? "Project restored." : "Project archived.",
                              ),
                            onError: (e) => toast.error(e.message),
                          },
                        ),
                    },
                    "separator",
                    {
                      icon: "trash",
                      label: "Delete",
                      tone: "danger",
                      onSelect: () => setDeleting(p),
                    },
                  ]}
                />
              </div>
            </div>
          ))}
        </div>
      )}
      <ProjectModal
        open={creating}
        onOpenChange={setCreating}
      />
      {editing && (
        <ProjectModal
          open
          onOpenChange={(o) => !o && setEditing(null)}
          project={editing}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name ?? "project"}?`}
        confirmLabel="Delete project"
        danger
        pending={remove.isPending}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              setDeleting(null);
              toast.success("Project deleted.");
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        All its tasks, docs and comments are deleted. Attached files stay in the library. To keep
        the tasks, archive the project instead.
      </ConfirmDialog>
    </>
  );
}
