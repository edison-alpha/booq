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
import { useState } from "react";
import { toast } from "sonner";
import { useStatusActions, useTaskActions } from "@/lib/api/projects";
import type { Task, TaskStatusDef } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/icon/icon";
import { Avatar } from "@/components/avatar/avatar";
import { PriorityFlag, StatusPill } from "@/modules/Projects/components/badges";
import { STATUS_COLORS, GROUPS, dueLabel } from "@/modules/Projects/utils/meta";
import { placeTask, taskFirst } from "@/modules/Projects/utils/reorder";

export function TaskCard({
  task,
  onOpen,
  dragging,
}: {
  task: Task;
  onOpen?: () => void;
  dragging?: boolean;
}) {
  const due = dueLabel(task);
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-2xl bg-s2 p-3 text-left shadow-sm transition",
        dragging && "rotate-1 shadow-pop ring-1 ring-blue",
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="-m-1 flex flex-col gap-1 rounded-xl p-1 text-left outline-none hover:bg-s3/60 focus-visible:ring-2 focus-visible:ring-blue2"
      >
        <span className="text-xs text-t3">{task.displayId}</span>
        <span className="text-[13px] font-semibold leading-snug">{task.title}</span>
      </button>
      <div className="flex flex-wrap items-center gap-2 text-xs text-t3">
        <PriorityFlag priority={task.priority} />
        {due && (
          <span className={cn("inline-flex items-center gap-1", due.late && "text-red")}>
            <Icon
              name="calendar"
              size={13}
            />
            {due.text}
          </span>
        )}
        {task.attachments > 0 && (
          <span className="inline-flex items-center gap-1">
            <Icon
              name="attach"
              size={13}
            />
            {task.attachments}
          </span>
        )}
        {task.comments > 0 && (
          <span className="inline-flex items-center gap-1">
            <Icon
              name="message"
              size={13}
            />
            {task.comments}
          </span>
        )}
        <span className="flex-1" />
        {task.assigneeName && (
          <span title={task.assigneeName}>
            <Avatar
              name={task.assigneeName}
              size={22}
            />
          </span>
        )}
      </div>
    </div>
  );
}

function DragCard({ task, onOpen }: { task: Task; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });
  const drop = useDroppable({ id: `t:${task.id}` });
  return (
    <div
      ref={(el) => {
        setNodeRef(el);
        drop.setNodeRef(el);
      }}
      {...attributes}
      {...listeners}
      className={cn(
        "touch-none rounded-2xl",
        isDragging && "opacity-30",
        drop.isOver && !isDragging && "ring-2 ring-blue2",
      )}
    >
      <TaskCard
        task={task}
        onOpen={onOpen}
      />
    </div>
  );
}

function Column({
  status,
  tasks,
  onOpen,
  onAdd,
}: {
  status: TaskStatusDef;
  tasks: Task[];
  onOpen: (id: string) => void;
  onAdd: (key: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status.key });
  return (
    <section
      ref={setNodeRef}
      aria-label={status.name}
      className={cn(
        "flex min-h-40 w-[290px] shrink-0 flex-col gap-2.5 rounded-3xl bg-s1 p-3 transition-colors",
        isOver && "bg-blue/10",
      )}
    >
      <div className="flex items-center gap-2 px-1.5">
        <StatusPill
          name={status.name}
          color={status.color}
        />
        <span className="flex-1 text-xs text-t3">{tasks.length}</span>
        <button
          type="button"
          aria-label={`Add a task to ${status.name}`}
          onClick={() => onAdd(status.key)}
          className="grid size-7 place-items-center rounded-full text-t2 outline-none hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2"
        >
          <Icon
            name="plus"
            size={16}
          />
        </button>
      </div>
      {tasks.length === 0 && <p className="px-2 py-3 text-xs text-t3">Drop a task here.</p>}
      {tasks.map((t) => (
        <DragCard
          key={t.id}
          task={t}
          onOpen={() => onOpen(t.id)}
        />
      ))}
    </section>
  );
}

function AddStatus({ projectId, onManage }: { projectId: string; onManage: () => void }) {
  const { create } = useStatusActions();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const save = () => {
    if (!name.trim()) return;
    create.mutate(
      { projectId, name: name.trim(), color: STATUS_COLORS[9], group: "active" },
      {
        onSuccess: () => {
          toast.success("Status added to Active.");
          setName("");
          setOpen(false);
        },
        onError: (e) => toast.error(e.message),
      },
    );
  };
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-11 w-[220px] shrink-0 items-center gap-2 rounded-2xl border border-dashed border-white/15 px-4 text-[13px] font-medium text-t2 outline-none hover:bg-s1 hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2"
      >
        <Icon
          name="plus"
          size={15}
        />
        Add status
      </button>
    );
  return (
    <div className="flex w-[220px] shrink-0 flex-col gap-2 rounded-2xl bg-s1 p-3">
      <input
        autoFocus
        aria-label="New status name"
        placeholder="Status name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          if (e.key === "Escape") setOpen(false);
        }}
        className="h-9 rounded-xl bg-s2 px-3 text-[13px] outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2"
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={!name.trim() || create.isPending}
          className="h-8 rounded-full bg-blue px-3 text-xs font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-blue2 disabled:opacity-50"
        >
          Add
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="h-8 rounded-full px-3 text-xs text-t2 outline-none hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2"
        >
          Cancel
        </button>
        <span className="flex-1" />
        <button
          type="button"
          onClick={onManage}
          className="text-xs text-t3 underline underline-offset-2 outline-none hover:text-t1 focus-visible:ring-2 focus-visible:ring-blue2"
        >
          More options
        </button>
      </div>
    </div>
  );
}

/** Tasks in columns by the project's own statuses, grouped Backlog, Active, Done, Complete. Drag a card to change its status. */
export function Board({
  tasks,
  statuses,
  onOpen,
  onAdd,
  projectId,
  onManage,
}: {
  tasks: Task[];
  statuses: TaskStatusDef[];
  onOpen: (id: string) => void;
  onAdd: (key: string) => void;
  projectId: string;
  onManage: () => void;
}) {
  const { update } = useTaskActions();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [active, setActive] = useState<Task | null>(null);

  const onEnd = (e: DragEndEvent) => {
    setActive(null);
    const t = tasks.find((x) => x.id === e.active.id);
    const over = e.over ? String(e.over.id) : null;
    const to = over && t ? placeTask(over, t, tasks, true) : null;
    if (!t || !to) return;
    update.mutate({ id: t.id, ...to }, { onError: (er) => toast.error(er.message) });
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={taskFirst}
      onDragStart={(e) => setActive(tasks.find((t) => t.id === e.active.id) ?? null)}
      onDragEnd={onEnd}
      onDragCancel={() => setActive(null)}
    >
      <div className="flex items-start gap-5 overflow-x-auto pb-3">
        {GROUPS.map((g) => {
          const inGroup = statuses.filter((s) => s.group === g.value);
          if (!inGroup.length) return null;
          return (
            <div
              key={g.value}
              role="group"
              aria-label={g.label}
              className="flex shrink-0 flex-col gap-2"
            >
              <span className="px-2 text-xs font-semibold uppercase tracking-wide text-t3">
                {g.label}
              </span>
              <div className="flex items-start gap-3">
                {inGroup.map((s) => (
                  <Column
                    key={s.id}
                    status={s}
                    tasks={tasks
                      .filter((t) => t.status === s.key)
                      .sort((a, b) => a.position - b.position)}
                    onOpen={onOpen}
                    onAdd={onAdd}
                  />
                ))}
              </div>
            </div>
          );
        })}
        <AddStatus
          projectId={projectId}
          onManage={onManage}
        />
      </div>
      <DragOverlay>
        {active && (
          <TaskCard
            task={active}
            dragging
          />
        )}
      </DragOverlay>
    </DndContext>
  );
}
