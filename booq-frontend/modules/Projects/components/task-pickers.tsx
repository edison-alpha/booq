"use client";

import { toast } from "sonner";
import { TextButton } from "@/components/button/button";
import { Avatar } from "@/components/avatar/avatar";
import { Icon } from "@/components/icon/icon";
import { DatePicker } from "@/components/pickers/date-picker";
import { OptionList } from "@/components/pickers/option-list";
import { PillButton } from "@/components/pickers/pill-button";
import { Popover } from "@/components/popover/popover";
import { useTaskActions } from "@/lib/api/projects";
import { useMembers } from "@/lib/api/resources";
import type { StatusGroup, Task, TaskAssignee, TaskPriority, TaskStatusDef } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { PRIORITY, dueLabel, isFinished, priorityOf } from "@/modules/Projects/utils/meta";

type Patch = Partial<Pick<Task, "status" | "priority" | "assigneeId" | "dueDate">> & {
  assigneeIds?: string[];
};

/** Updates a stored task. Pass `onChange` instead to edit a draft that is not saved yet. */
function useApply(task: Pick<Task, "id">, onChange?: (p: Patch) => void) {
  const { update } = useTaskActions();
  return (patch: Patch) =>
    onChange
      ? onChange(patch)
      : update.mutate({ id: task.id, ...patch }, { onError: (e) => toast.error(e.message) });
}

/** Progress ring in the colour of the status. Finished statuses are a filled circle with a tick. */
export function StatusIcon({
  color,
  group,
  size = 16,
}: {
  color: string;
  group: StatusGroup;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      aria-hidden="true"
      className="shrink-0"
    >
      {isFinished(group) ? (
        <>
          <circle
            cx="7"
            cy="7"
            r="6.2"
            fill={color}
          />
          <path
            d="M4.4 7.2 6.2 9 9.7 5.3"
            fill="none"
            stroke="var(--s1)"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <circle
            cx="7"
            cy="7"
            r="5.4"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
            strokeDasharray={group === "backlog" ? "1.9 2.1" : undefined}
          />
          {group === "active" && (
            <path
              d="M7 3.4A3.6 3.6 0 0 1 7 10.6Z"
              fill={color}
            />
          )}
        </>
      )}
    </svg>
  );
}

export function PriorityGlyph({ priority }: { priority: TaskPriority }) {
  return (
    <span style={{ color: priorityOf(priority).color }}>
      <Icon
        name="flag"
        size={15}
      />
    </span>
  );
}

export function StatusPicker({
  task,
  statuses,
  onChange,
  iconOnly,
}: {
  task: Pick<Task, "id" | "status" | "statusName" | "statusColor" | "statusGroup">;
  statuses: TaskStatusDef[];
  onChange?: (p: Patch) => void;
  iconOnly?: boolean;
}) {
  const apply = useApply(task, onChange);
  return (
    <Popover
      width={220}
      trigger={
        <PillButton
          aria-label={`Status: ${task.statusName}`}
          className={iconOnly ? "size-7 justify-center px-0" : undefined}
        >
          <StatusIcon
            color={task.statusColor}
            group={task.statusGroup}
          />
          {!iconOnly && <span className="truncate">{task.statusName}</span>}
        </PillButton>
      }
    >
      {(close) => (
        <OptionList
          selected={[task.status]}
          onPick={(id) => {
            apply({ status: id });
            close();
          }}
          options={statuses.map((s) => ({
            id: s.key,
            label: s.name,
            leading: (
              <StatusIcon
                color={s.color}
                group={s.group}
              />
            ),
          }))}
        />
      )}
    </Popover>
  );
}

export function PriorityPicker({
  task,
  onChange,
  label,
}: {
  task: Pick<Task, "id" | "priority">;
  onChange?: (p: Patch) => void;
  label?: boolean;
}) {
  const apply = useApply(task, onChange);
  const p = priorityOf(task.priority);
  return (
    <Popover
      width={190}
      trigger={
        <PillButton
          aria-label={`Priority: ${p.label}`}
          className={label ? undefined : "size-7 justify-center px-0"}
        >
          <PriorityGlyph priority={task.priority} />
          {label && <span>{p.label}</span>}
        </PillButton>
      }
    >
      {(close) => (
        <OptionList
          selected={[task.priority]}
          onPick={(id) => {
            apply({ priority: id as TaskPriority });
            close();
          }}
          options={PRIORITY.map((x) => ({
            id: x.value,
            label: x.label,
            leading: <PriorityGlyph priority={x.value} />,
          }))}
        />
      )}
    </Popover>
  );
}

/** Up to two avatars, then "+N". */
export function AssigneeStack({ people, size = 22 }: { people: TaskAssignee[]; size?: number }) {
  const shown = people.slice(0, 2);
  return (
    <span className="flex items-center">
      {shown.map((p, i) => (
        <span
          key={p.id}
          title={p.name}
          className={cn("rounded-full ring-2 ring-s1", i > 0 && "-ml-1.5")}
        >
          <Avatar
            name={p.name}
            size={size}
          />
        </span>
      ))}
      {people.length > shown.length && (
        <span
          title={people
            .slice(2)
            .map((p) => p.name)
            .join(", ")}
          className="-ml-1.5 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-s3 px-1 text-[11px] font-semibold text-t2 ring-2 ring-s1"
        >
          +{people.length - shown.length}
        </span>
      )}
    </span>
  );
}

/** Several people can own a task. The picker stays open so each click adds or removes one. */
export function AssigneePicker({
  task,
  onChange,
  compact,
}: {
  task: Pick<Task, "id" | "assignees">;
  onChange?: (p: Patch) => void;
  compact?: boolean;
}) {
  const apply = useApply(task, onChange);
  const members = useMembers();
  const people = task.assignees ?? [];
  const ids = people.map((p) => p.id);
  const label = people.length ? people.map((p) => p.name.split(" ")[0]).join(", ") : "Unassigned";
  return (
    <Popover
      width={260}
      trigger={
        <PillButton
          empty={!people.length}
          aria-label={`Assignees: ${people.length ? people.map((p) => p.name).join(", ") : "nobody"}`}
          className={compact ? "min-w-7 justify-center px-1" : undefined}
        >
          {people.length ? (
            <AssigneeStack people={people} />
          ) : (
            <Icon
              name="users"
              size={15}
            />
          )}
          {!compact && people.length <= 1 && <span className="truncate">{label}</span>}
        </PillButton>
      }
    >
      <OptionList
        searchable
        header="Assign to one or more people"
        placeholder="Search people..."
        selected={ids}
        onPick={(id) =>
          apply({ assigneeIds: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] })
        }
        options={(members.data?.data ?? []).map((m) => ({
          id: m.id,
          label: m.name,
          search: m.name,
          leading: (
            <Avatar
              name={m.name}
              size={20}
            />
          ),
        }))}
      />
      {ids.length > 0 && (
        <TextButton
          className="m-1"
          onClick={() => apply({ assigneeIds: [] })}
        >
          Unassign everyone
        </TextButton>
      )}
    </Popover>
  );
}

export function DuePicker({
  task,
  onChange,
  compact,
}: {
  task: Pick<Task, "id" | "dueDate" | "statusGroup">;
  onChange?: (p: Patch) => void;
  compact?: boolean;
}) {
  const apply = useApply(task, onChange);
  const due = dueLabel(task);
  const hot = due?.state === "late" || due?.state === "today";
  return (
    <Popover
      trigger={
        <PillButton
          empty={!task.dueDate}
          tone={due?.state === "late" ? "over" : undefined}
          aria-label={`Due date: ${due ? `${due.text}${due.state === "late" ? ", overdue" : ""}` : "not set"}`}
          className={cn(
            compact && !task.dueDate && "size-7 justify-center px-0",
            due?.state === "today" && "text-amber",
          )}
        >
          <Icon
            name={hot ? "warning" : "calendar"}
            size={14}
          />
          {(task.dueDate || !compact) && <span>{due?.text ?? "Set date"}</span>}
        </PillButton>
      }
    >
      {(close) => (
        <DatePicker
          value={task.dueDate}
          onPick={(v) => {
            apply({ dueDate: v });
            close();
          }}
        />
      )}
    </Popover>
  );
}
