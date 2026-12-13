"use client";

import { useRouter } from "next/navigation";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useProjectActions, useProjects, useTaskActions, useTasks } from "@/lib/api/projects";
import { Button } from "@/components/button/button";
import { ConfirmDialog } from "@/components/modal/confirm-dialog";
import { DropdownMenu } from "@/components/dropdown/dropdown-menu";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { SearchInput } from "@/components/input/search-input";
import { BackLink } from "@/components/layout/back-link";
import { PageHead } from "@/components/layout/page-head";
import {
  ProjectSkeleton,
  TaskBoardSkeleton,
  TaskListSkeleton,
} from "@/modules/Projects/components/skeletons";
import { NotFound } from "@/components/not-found/not-found";
import { Board } from "@/modules/Projects/components/board";
import { ProjectDocs } from "@/modules/Projects/components/project-docs";
import { ProjectModal } from "@/modules/Projects/components/project-modal";
import { ProjectFiles } from "@/modules/Projects/components/project-files";
import { ProjectOverview } from "@/modules/Projects/components/project-overview";
import { ProjectTabs } from "@/modules/Projects/components/project-tabs";
import { StatusManager } from "@/modules/Projects/components/status-manager";
import { TaskList } from "@/modules/Projects/components/task-list";
import { ActiveFilters, TaskToolbar } from "@/modules/Projects/components/task-toolbar";
import {
  DEFAULT_VIEW,
  filterTasks,
  groupTasks,
  type TaskView,
} from "@/modules/Projects/utils/view";
import { TaskModal } from "@/modules/Projects/components/task-modal";
import { TaskPanel } from "@/modules/Projects/components/task-panel";

const VIEWS = ["overview", "list", "board", "files", "docs"] as const;

/** The route carries the short project number (P-3); the real id stays the key for every API call. */
export function Project({ id: ref, taskRef }: { id: string; taskRef?: string }) {
  const projects = useProjects();
  if (projects.isPending) return <ProjectSkeleton />;
  if (projects.isError)
    return (
      <ErrorState
        message={projects.error.message}
        onRetry={() => void projects.refetch()}
      />
    );
  const found = projects.data.data.find(
    (p) => p.id === ref || p.displayId.toLowerCase() === ref.toLowerCase(),
  );
  if (!found)
    return (
      <NotFound
        what="Project"
        backHref="/projects"
        backLabel="Projects"
      />
    );
  return (
    <ProjectView
      id={found.id}
      slug={found.displayId}
      taskRef={taskRef}
    />
  );
}

function ProjectView({ id, slug, taskRef }: { id: string; slug: string; taskRef?: string }) {
  const router = useRouter();
  const projects = useProjects();
  const { update, remove } = useProjectActions();
  const taskActions = useTaskActions();
  const [view, setView] = useQueryState("view", parseAsStringLiteral(VIEWS).withDefault("list"));
  const [legacy] = useQueryState("task", parseAsString);
  const [open, setOpenState] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [search, setSearch] = useState("");
  const [taskView, setTaskView] = useState<TaskView>(DEFAULT_VIEW);
  const tasks = useTasks({ project: id, q: search });
  const loaded = tasks.data?.data;
  const query = view === "list" ? "" : `?view=${view}`;
  const setOpen = (t: string | null) => {
    setOpenState(t);
    if (!t) window.history.replaceState(null, "", `/projects/${slug}${query}`);
  };

  // Open the task named by the link: /projects/P-3/T-12, or the old ?task=<id> form.
  useEffect(() => {
    if (started || !loaded) return;
    setStarted(true);
    const t = taskRef
      ? loaded.find((x) => x.displayId.toLowerCase() === taskRef.toLowerCase())
      : loaded.find((x) => x.id === legacy);
    if (t) setOpenState(t.id);
  }, [started, loaded, taskRef, legacy]);

  // While a task is open the address bar reads /projects/P-3/T-12.
  useEffect(() => {
    const t = open ? loaded?.find((x) => x.id === open) : null;
    if (t) window.history.replaceState(null, "", `/projects/${slug}/${t.displayId}${query}`);
  }, [open, loaded, slug, query]);
  /** null: closed. "": open with the project's default status. Otherwise the key of the status to start in. */
  const [adding, setAdding] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [managing, setManaging] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (projects.isPending) return <ProjectSkeleton />;
  if (projects.isError)
    return (
      <ErrorState
        message={projects.error.message}
        onRetry={() => void projects.refetch()}
      />
    );
  const project = projects.data.data.find((p) => p.id === id);
  if (!project)
    return (
      <NotFound
        what="Project"
        backHref="/projects"
        backLabel="Projects"
      />
    );
  const list = tasks.data?.data ?? [];
  const statuses = project.statuses;
  const counts: Record<string, number> = {};
  for (const t of list) counts[t.status] = (counts[t.status] ?? 0) + 1;
  const showTasks = view === "list" || view === "board";
  const groups = groupTasks(list, statuses, taskView);
  const addInline = (status: string, title: string) =>
    taskActions.create.mutate(
      { projectId: id, title, status },
      { onError: (e) => toast.error(e.message) },
    );

  return (
    <>
      <BackLink href="/projects">Projects</BackLink>
      <PageHead
        title={project.name}
        subtitle={
          project.description ||
          `${project.displayId} · ${project.done} of ${project.tasks} tasks done`
        }
        actions={
          <>
            <Button
              variant="primary"
              icon="plus"
              onClick={() => setAdding("")}
            >
              New task
            </Button>
            <DropdownMenu
              align="end"
              trigger={
                <button
                  type="button"
                  aria-label="Project options"
                  className="grid size-10 place-items-center rounded-full bg-s2 outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2"
                >
                  <span aria-hidden="true">···</span>
                </button>
              }
              items={[
                { icon: "settings", label: "Edit project", onSelect: () => setEditing(true) },
                { icon: "kanban", label: "Edit statuses", onSelect: () => setManaging(true) },
                {
                  icon: "folder",
                  label: project.status === "archived" ? "Restore project" : "Archive project",
                  onSelect: () =>
                    update.mutate(
                      { id, status: project.status === "archived" ? "active" : "archived" },
                      {
                        onSuccess: () => {
                          toast.success(
                            project.status === "archived"
                              ? "Project restored."
                              : "Project archived.",
                          );
                          if (project.status !== "archived") router.push("/projects");
                        },
                        onError: (e) => toast.error(e.message),
                      },
                    ),
                },
                "separator",
                {
                  icon: "trash",
                  label: "Delete project",
                  tone: "danger",
                  onSelect: () => setDeleting(true),
                },
              ]}
            />
          </>
        }
      />
      <ProjectTabs
        value={view}
        onChange={(v) => void setView(v)}
        tabs={[
          { value: "overview", label: "Overview", icon: "chart" },
          { value: "list", label: "List", icon: "jobs", count: list.length },
          { value: "board", label: "Board", icon: "kanban" },
          { value: "files", label: "Files", icon: "image" },
          { value: "docs", label: "Docs", icon: "doc" },
        ]}
        trailing={
          showTasks && (
            <>
              {view === "list" && (
                <TaskToolbar
                  view={taskView}
                  onChange={setTaskView}
                  tasks={list}
                />
              )}
              <Button
                size="sm"
                icon="kanban"
                onClick={() => setManaging(true)}
              >
                Statuses
              </Button>
              <SearchInput
                label="Search tasks"
                placeholder="Search tasks"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="my-1 w-56"
                inputClassName="bg-s1"
              />
            </>
          )
        }
      />

      {view === "overview" && (
        <ProjectOverview
          project={project}
          tasks={list}
          onOpen={(t) => void setOpen(t)}
          onManageStatuses={() => setManaging(true)}
        />
      )}
      {view === "files" && (
        <ProjectFiles
          projectId={id}
          onOpenTask={(t) => void setOpen(t)}
        />
      )}
      {view === "docs" && <ProjectDocs projectId={id} />}
      {showTasks &&
        tasks.isPending &&
        (view === "board" ? <TaskBoardSkeleton /> : <TaskListSkeleton />)}
      {showTasks && tasks.isError && (
        <ErrorState
          message={tasks.error.message}
          onRetry={() => void tasks.refetch()}
        />
      )}
      {view === "board" && tasks.isSuccess && list.length === 0 && !search && (
        <EmptyState
          icon="jobs"
          title="No tasks in this project"
          hint="Add the first task, then attach the files it needs."
          action={
            <Button
              variant="primary"
              icon="plus"
              onClick={() => setAdding("")}
            >
              New task
            </Button>
          }
        />
      )}
      {showTasks && tasks.isSuccess && list.length === 0 && search && (
        <p className="text-[13px] text-t2">No task matches &ldquo;{search}&rdquo;.</p>
      )}
      {tasks.isSuccess && view === "board" && list.length > 0 && (
        <Board
          tasks={list}
          statuses={statuses}
          onOpen={(t) => void setOpen(t)}
          onAdd={setAdding}
          projectId={id}
          onManage={() => setManaging(true)}
        />
      )}
      {tasks.isSuccess && view === "list" && (
        <TaskList
          groups={groups}
          statuses={statuses}
          canMove={taskView.group === "status"}
          reorder={taskView.sort === "manual"}
          onOpen={(t) => void setOpen(t)}
          onAdd={taskView.group === "status" ? addInline : undefined}
        />
      )}

      <TaskPanel
        id={open}
        onClose={() => void setOpen(null)}
      />
      <StatusManager
        open={managing}
        onOpenChange={setManaging}
        projectId={id}
        statuses={statuses}
        counts={counts}
      />
      {adding !== null && (
        <TaskModal
          open
          onOpenChange={(o) => !o && setAdding(null)}
          projectId={id}
          statuses={statuses}
          status={adding || undefined}
          onCreated={(t) => void setOpen(t)}
        />
      )}
      {editing && (
        <ProjectModal
          open
          onOpenChange={(o) => !o && setEditing(false)}
          project={project}
        />
      )}
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`Delete ${project.name}?`}
        confirmLabel="Delete project"
        danger
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(id, {
            onSuccess: () => {
              toast.success("Project deleted.");
              router.push("/projects");
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        All {project.tasks} tasks in it, its docs and their comments are deleted. Attached files
        stay in the library. To keep the tasks, archive the project instead.
      </ConfirmDialog>
    </>
  );
}
