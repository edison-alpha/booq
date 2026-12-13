"use client";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/icon/icon";
import { DropdownMenu } from "@/components/dropdown/dropdown-menu";
import { ConfirmDialog } from "@/components/modal/confirm-dialog";
import { useTaskActions } from "@/lib/api/projects";
import { PlatformPicker, TagRow } from "@/modules/Projects/components/task-meta";
import type { Task, TaskStatusDef } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import {
  AssigneePicker,
  DuePicker,
  PriorityPicker,
  StatusPicker,
} from "@/modules/Projects/components/task-pickers";
import { isFinished } from "@/modules/Projects/utils/meta";
import { placeTask, taskFirst } from "@/modules/Projects/utils/reorder";

export type TaskGroup = {
  key: string;
  name: string;
  color: string;
  tasks: Task[];
};

/** Status and name, assignee, due date, priority, more. */
const COLS = "grid-cols-[minmax(220px,1fr)_110px_150px_120px_64px_32px]";

/** Actions for one task, opened from the row's more button. */
export function TaskMenu({
  task,
  statuses,
  onOpen,
  trigger,
}: {
  task: Task;
  statuses: TaskStatusDef[];
  onOpen: (id: string) => void;
  trigger: ReactNode;
}) {
  const { update, create, remove } = useTaskActions();
  const [asking, setAsking] = useState(false);
  const done = isFinished(task.statusGroup);
  const target = done
    ? statuses.find((s) => s.group === "active")
    : (statuses.find((s) => s.group === "done") ?? statuses.find((s) => s.group === "complete"));
  return (
    <>
      <DropdownMenu
        trigger={trigger}
        items={[
          { icon: "expand", label: "Open", onSelect: () => onOpen(task.id) },
          {
            icon: "check",
            label: done ? "Reopen" : "Mark complete",
            hidden: !target,
            onSelect: () =>
              target &&
              update.mutate(
                { id: task.id, status: target.key },
                { onError: (e) => toast.error(e.message) },
              ),
          },
          "separator",
          {
            icon: "copy",
            label: "Duplicate",
            onSelect: () =>
              create.mutate(
                {
                  projectId: task.projectId,
                  title: `${task.title} (copy)`,
                  description: task.description,
                  status: task.status,
                  priority: task.priority,
                  assigneeId: task.assigneeId,
                  dueDate: task.dueDate,
                  labels: task.labels,
                  topic: task.topic,
                },
                {
                  onSuccess: (t) => toast.success(`${t.displayId} created.`),
                  onError: (e) => toast.error(e.message),
                },
              ),
          },
          {
            icon: "link",
            label: "Copy link",
            onSelect: () => {
              const url = `${location.origin}/projects/${task.projectDisplayId}/${task.displayId}`;
              navigator.clipboard
                ?.writeText(url)
                .then(() => toast.success("Link copied."))
                .catch(() => toast.error("The link could not be copied."));
            },
          },
          "separator",
          { icon: "trash", label: "Delete", tone: "danger", onSelect: () => setAsking(true) },
        ]}
      />
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`Delete ${task.displayId}?`}
        confirmLabel="Delete task"
        danger
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(task.id, {
            onSuccess: () => {
              setAsking(false);
              toast.success("Task deleted.");
            },
            onError: (e) => toast.error(e.message),
          })
        }
      >
        &ldquo;{task.title}&rdquo; and its comments are deleted. Attached files stay in the library.
      </ConfirmDialog>
    </>
  );
}

function Row({
  t,
  list,
  onOpen,
  showProject,
  canDrag,
}: {
  t: Task;
  list: TaskStatusDef[];
  onOpen: (id: string) => void;
  showProject?: boolean;
  canDrag: boolean;
}) {
  const drag = useDraggable({ id: t.id, disabled: !canDrag });
  const drop = useDroppable({ id: `t:${t.id}`, disabled: !canDrag });
  const done = isFinished(t.statusGroup);
  return (
    <li
      ref={(el) => {
        drag.setNodeRef(el);
        drop.setNodeRef(el);
      }}
      {...(canDrag ? drag.listeners : {})}
      {...(canDrag ? drag.attributes : {})}
      className={cn(
        "group relative grid min-h-[42px] items-center gap-2 border-b border-line pl-5 pr-3 hover:bg-s2",
        COLS,
        canDrag && "cursor-grab active:cursor-grabbing",
        drag.isDragging && "opacity-40",
        drop.isOver &&
          !drag.isDragging &&
          "before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:rounded-full before:bg-blue2",
      )}
    >
      {canDrag && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0.5 top-1/2 grid h-6 w-3 -translate-y-1/2 place-items-center text-t3 opacity-0 group-hover:opacity-100"
        >
          <svg
            width="8"
            height="14"
            viewBox="0 0 8 14"
            fill="currentColor"
          >
            {[2, 7, 12].flatMap((y) =>
              [2, 6].map((x) => (
                <circle
                  key={`${x}${y}`}
                  cx={x}
                  cy={y}
                  r="1.1"
                />
              )),
            )}
          </svg>
        </span>
      )}
      <div className="flex min-w-0 items-center gap-1.5">
        <StatusPicker
          task={t}
          statuses={list}
          iconOnly
        />
        <button
          type="button"
          onClick={() => onOpen(t.id)}
          className="flex min-w-0 items-center gap-2 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-blue2"
        >
          <span className="shrink-0 text-[11.5px] text-t3">{t.displayId}</span>
          <span className={cn("truncate text-sm", done && "text-t3 line-through")}>{t.title}</span>
          {showProject && <span className="shrink-0 text-xs text-t3">{t.projectName}</span>}
          {t.topic && (
            <span
              title={`Topic: ${t.topic}`}
              className="hidden max-w-[110px] shrink-0 items-center gap-1 truncate rounded-md bg-blue/15 px-1.5 text-[11.5px] leading-5 text-blue2 lg:inline-flex"
            >
              {t.topic}
            </span>
          )}
          <span className="hidden lg:inline-flex">
            <TagRow tags={t.labels} />
          </span>
          {t.attachments > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-t3">
              <Icon
                name="attach"
                size={12}
              />
              {t.attachments}
            </span>
          )}
          {t.comments > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-t3">
              <Icon
                name="message"
                size={12}
              />
              {t.comments}
            </span>
          )}
        </button>
      </div>
      <div className="min-w-0">
        <PlatformPicker
          task={t}
          compact
        />
      </div>
      <div className="min-w-0">
        <AssigneePicker task={t} />
      </div>
      <div className="min-w-0">
        <DuePicker task={t} />
      </div>
      <div>
        <PriorityPicker task={t} />
      </div>
      <TaskMenu
        task={t}
        statuses={list}
        onOpen={onOpen}
        trigger={
          <button
            type="button"
            aria-label={`Actions for ${t.title}`}
            className="grid size-8 place-items-center rounded-lg text-t3 opacity-0 outline-none hover:bg-s3 hover:text-t1 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-blue2 group-hover:opacity-100 data-[state=open]:opacity-100"
          >
            <Icon
              name="more"
              size={16}
            />
          </button>
        }
      />
    </li>
  );
}

function Composer({ onAdd, onCancel }: { onAdd: (title: string) => void; onCancel: () => void }) {
  return (
    <div className="flex h-10 items-center gap-3 border-b border-line bg-s2 px-4">
      <Icon
        name="plus"
        size={15}
        className="text-t3"
      />
      <input
        autoFocus
        aria-label="New task name"
        placeholder="Task name. Enter adds it, Esc cancels"
        onBlur={onCancel}
        onKeyDown={(e) => {
          if (e.key === "Escape") onCancel();
          if (e.key === "Enter" && e.currentTarget.value.trim()) {
            onAdd(e.currentTarget.value.trim());
            e.currentTarget.value = "";
          }
        }}
        className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-t3"
      />
    </div>
  );
}

function Block({
  g,
  children,
  droppable,
}: {
  g: TaskGroup;
  children: ReactNode;
  droppable: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `g:${g.key}`, disabled: !droppable });
  return (
    <section
      ref={setNodeRef}
      aria-label={g.name}
      className={cn("rounded-xl transition-colors", isOver && "bg-blue/5")}
    >
      {children}
    </section>
  );
}

/**
 * Tasks as a table grouped the way ClickUp lists them. With `onAdd` each group has an inline
 * composer, and with `canMove` a row can be dragged into another group to change its status.
 */
export function TaskList({
  groups,
  onOpen,
  onAdd,
  canMove,
  reorder,
  showProject,
  statuses,
}: {
  groups: TaskGroup[];
  onOpen: (id: string) => void;
  onAdd?: (groupKey: string, title: string) => void;
  canMove?: boolean;
  /** Rows keep the order they are dragged into. Off while the list is sorted by something else. */
  reorder?: boolean;
  showProject?: boolean;
  /** Statuses of the project, or a lookup by project id. */
  statuses: TaskStatusDef[] | ((projectId: string) => TaskStatusDef[]);
}) {
  const { update } = useTaskActions();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [shut, setShut] = useState<Record<string, boolean>>({});
  const [composer, setComposer] = useState<string | null>(null);
  const [dragging, setDragging] = useState<Task | null>(null);
  const all = groups.flatMap((g) => g.tasks);
  const listOf = (pid: string) => (typeof statuses === "function" ? statuses(pid) : statuses);

  const onEnd = (e: DragEndEvent) => {
    setDragging(null);
    const t = all.find((x) => x.id === e.active.id);
    const over = e.over ? String(e.over.id) : null;
    const to = over && t ? placeTask(over, t, all, !!reorder) : null;
    if (!t || !to) return;
    update.mutate({ id: t.id, ...to }, { onError: (er) => toast.error(er.message) });
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={taskFirst}
      onDragStart={(e) => setDragging(all.find((t) => t.id === e.active.id) ?? null)}
      onDragEnd={onEnd}
      onDragCancel={() => setDragging(null)}
    >
      <div className="overflow-x-auto rounded-3xl bg-s1 p-2">
        <div className="min-w-[780px]">
          <div
            className={cn(
              "grid items-center gap-2 border-b border-line py-2 pl-5 pr-3 text-xs font-medium text-t3",
              COLS,
            )}
          >
            <span className="pl-9">Name</span>
            <span className="px-2">Published</span>
            <span className="px-2">Assignee</span>
            <span className="px-2">Due date</span>
            <span className="px-2">Priority</span>
            <span />
          </div>
          {groups.map((g) => {
            const closed = shut[g.key] ?? false;
            return (
              <Block
                key={g.key}
                g={g}
                droppable={!!canMove}
              >
                <div className="flex h-10 items-center gap-2 px-1.5 pt-2">
                  <button
                    type="button"
                    aria-expanded={!closed}
                    aria-label={`${closed ? "Expand" : "Collapse"} ${g.name}`}
                    onClick={() => setShut({ ...shut, [g.key]: !closed })}
                    className="grid size-6 place-items-center rounded-md text-t3 outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2"
                  >
                    <Icon
                      name="chevronRight"
                      size={14}
                      className={cn("transition-transform", !closed && "rotate-90")}
                    />
                  </button>
                  <span
                    className="inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[11.5px] font-bold uppercase tracking-wide"
                    style={{ color: g.color, background: `${g.color}26` }}
                  >
                    <i
                      aria-hidden="true"
                      className="size-2 rounded-full"
                      style={{ background: g.color }}
                    />
                    {g.name}
                  </span>
                  <span className="text-xs font-medium text-t3">{g.tasks.length}</span>
                  {onAdd && (
                    <button
                      type="button"
                      aria-label={`Add a task to ${g.name}`}
                      onClick={() => setComposer(g.key)}
                      className="grid size-6 place-items-center rounded-md text-t3 outline-none hover:bg-s3 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2"
                    >
                      <Icon
                        name="plus"
                        size={14}
                      />
                    </button>
                  )}
                </div>
                {!closed && (
                  <>
                    <ul>
                      {g.tasks.map((t) => (
                        <Row
                          key={t.id}
                          t={t}
                          list={listOf(t.projectId)}
                          onOpen={onOpen}
                          showProject={showProject}
                          canDrag={!!canMove}
                        />
                      ))}
                    </ul>
                    {g.tasks.length === 0 && !onAdd && (
                      <p className="px-6 py-2 text-xs text-t3">No tasks.</p>
                    )}
                    {onAdd &&
                      (composer === g.key ? (
                        <Composer
                          onCancel={() => setComposer(null)}
                          onAdd={(title) => onAdd(g.key, title)}
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setComposer(g.key)}
                          className="flex h-9 w-full items-center gap-2 border-b border-line pl-6 pr-3 text-[13px] text-t3 outline-none hover:bg-s2 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2"
                        >
                          <Icon
                            name="plus"
                            size={14}
                          />
                          Add task
                        </button>
                      ))}
                  </>
                )}
              </Block>
            );
          })}
        </div>
      </div>
      <DragOverlay>
        {dragging && (
          <div className="rounded-xl bg-s3 px-4 py-2 text-[13px] font-medium shadow-pop ring-1 ring-blue">
            {dragging.title}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
