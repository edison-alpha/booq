import type { Task, TaskStatusDef } from "@/lib/api/types";
import type { TaskGroup } from "@/modules/Projects/components/task-list";
import { PRIORITY, isFinished } from "@/modules/Projects/utils/meta";

export type GroupBy = "status" | "priority" | "assignee" | "due" | "none";
export type SortBy = "manual" | "title" | "due" | "priority" | "created";

export type TaskView = {
  group: GroupBy;
  sort: SortBy;
  assignees: string[];
  priorities: string[];
};

export const DEFAULT_VIEW: TaskView = {
  group: "status",
  sort: "manual",
  assignees: [],
  priorities: [],
};

export const GROUP_OPTIONS: { value: GroupBy; label: string }[] = [
  { value: "status", label: "Status" },
  { value: "priority", label: "Priority" },
  { value: "assignee", label: "Assignee" },
  { value: "due", label: "Due date" },
  { value: "none", label: "None" },
];

export const SORT_OPTIONS: { value: SortBy; label: string }[] = [
  { value: "manual", label: "Manual" },
  { value: "title", label: "Title" },
  { value: "due", label: "Due date" },
  { value: "priority", label: "Priority" },
  { value: "created", label: "Created" },
];

const RANK = { urgent: 0, high: 1, medium: 2, low: 3 } as const;

function sorted(tasks: Task[], by: SortBy) {
  const a = [...tasks];
  if (by === "title") a.sort((x, y) => x.title.localeCompare(y.title));
  else if (by === "due") a.sort((x, y) => (x.dueDate ?? "9999").localeCompare(y.dueDate ?? "9999"));
  else if (by === "priority") a.sort((x, y) => RANK[x.priority] - RANK[y.priority]);
  else if (by === "created") a.sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  else a.sort((x, y) => x.position - y.position);
  return a;
}

export const filterTasks = (tasks: Task[], v: TaskView) =>
  tasks.filter(
    (t) =>
      (!v.assignees.length || v.assignees.includes(t.assigneeId ?? "none")) &&
      (!v.priorities.length || v.priorities.includes(t.priority)),
  );

const GREY = "#9ca3af";

/** Splits tasks into the groups the list shows. Grouping by status keeps every status, even empty ones. */
export function groupTasks(tasks: Task[], statuses: TaskStatusDef[], v: TaskView): TaskGroup[] {
  const list = sorted(filterTasks(tasks, v), v.sort);
  if (v.group === "none") return [{ key: "all", name: "All tasks", color: GREY, tasks: list }];
  if (v.group === "status")
    return statuses.map((s) => ({
      key: s.key,
      name: s.name,
      color: s.color,
      tasks: list.filter((t) => t.status === s.key),
    }));
  if (v.group === "priority")
    return PRIORITY.map((p) => ({
      key: p.value,
      name: p.label,
      color: p.color,
      tasks: list.filter((t) => t.priority === p.value),
    })).filter((g) => g.tasks.length);
  if (v.group === "assignee") {
    const names = new Map<string, string>();
    for (const t of list) names.set(t.assigneeId ?? "none", t.assigneeName ?? "Unassigned");
    return [...names].map(([id, name]) => ({
      key: id,
      name,
      color: GREY,
      tasks: list.filter((t) => (t.assigneeId ?? "none") === id),
    }));
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const week = new Date(today);
  week.setDate(week.getDate() + 7);
  const bucket = (t: Task) => {
    if (!t.dueDate) return "none";
    const d = new Date(`${t.dueDate}T00:00:00`);
    if (!isFinished(t.statusGroup) && d < today) return "late";
    if (d.getTime() === today.getTime()) return "today";
    return d <= week ? "week" : "later";
  };
  return [
    { key: "late", name: "Overdue", color: "#ef4444" },
    { key: "today", name: "Today", color: "#f59e0b" },
    { key: "week", name: "Next 7 days", color: "#3b82f6" },
    { key: "later", name: "Later", color: "#8b5cf6" },
    { key: "none", name: "No due date", color: GREY },
  ]
    .map((g) => ({ ...g, tasks: list.filter((t) => bucket(t) === g.key) }))
    .filter((g) => g.tasks.length);
}
