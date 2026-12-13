import { PLATFORMS, type Task, type TaskStatusDef } from "@/lib/api/types";
import type { TaskGroup } from "@/modules/Projects/components/task-list";
import { PRIORITY, isFinished } from "@/modules/Projects/utils/meta";

export type GroupBy = "status" | "priority" | "assignee" | "topic" | "platform" | "due" | "none";
export type SortBy = "manual" | "title" | "due" | "priority" | "created";

export type TaskView = {
  group: GroupBy;
  sort: SortBy;
  assignees: string[];
  priorities: string[];
  topics: string[];
  platforms: string[];
  tags: string[];
};

export const DEFAULT_VIEW: TaskView = {
  group: "status",
  sort: "manual",
  assignees: [],
  priorities: [],
  topics: [],
  platforms: [],
  tags: [],
};

/** How many filters are switched on. */
export const filterCount = (v: TaskView) =>
  v.assignees.length + v.priorities.length + v.topics.length + v.platforms.length + v.tags.length;

export const CLEAR_FILTERS = { assignees: [], priorities: [], topics: [], platforms: [], tags: [] };

export const NO_TOPIC = "__none";
export const NOT_PUBLISHED = "__none";

export const GROUP_OPTIONS: { value: GroupBy; label: string }[] = [
  { value: "status", label: "Status" },
  { value: "priority", label: "Priority" },
  { value: "assignee", label: "Assignee" },
  { value: "topic", label: "Topic" },
  { value: "platform", label: "Platform" },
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
      (!v.priorities.length || v.priorities.includes(t.priority)) &&
      (!v.topics.length || v.topics.includes(t.topic || NO_TOPIC)) &&
      (!v.platforms.length ||
        (t.publications.length
          ? t.publications.some((p) => v.platforms.includes(p.platform))
          : v.platforms.includes(NOT_PUBLISHED))) &&
      (!v.tags.length || t.labels.some((l) => v.tags.includes(l))),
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
  if (v.group === "topic") {
    const names = [...new Set(list.map((t) => t.topic).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b),
    );
    return [...names, ""]
      .map((n) => ({
        key: n || NO_TOPIC,
        name: n || "No topic",
        color: GREY,
        tasks: list.filter((t) => t.topic === n),
      }))
      .filter((g) => g.tasks.length);
  }
  if (v.group === "platform") {
    // A task live on two platforms shows under both. Planned-only and unplanned tasks get their own groups.
    const live = (t: Task, p: string) =>
      t.publications.some((x) => x.platform === p && x.state === "published");
    const planned = (t: Task) =>
      t.publications.length > 0 && !t.publications.some((x) => x.state === "published");
    return [
      ...PLATFORMS.map((p) => ({
        key: p,
        name: p,
        color: GREY,
        tasks: list.filter((t) => live(t, p)),
      })),
      { key: "planned", name: "Planned, not live yet", color: GREY, tasks: list.filter(planned) },
      {
        key: NOT_PUBLISHED,
        name: "Not published",
        color: GREY,
        tasks: list.filter((t) => !t.publications.length),
      },
    ].filter((g) => g.tasks.length);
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
