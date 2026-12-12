import type { StatusGroup, Task, TaskPriority } from "@/lib/api/types";

/** The four groups every status belongs to. The names inside each group are free. */
export const GROUPS: { value: StatusGroup; label: string; hint: string }[] = [
  { value: "backlog", label: "Backlog", hint: "Ideas and work that is not planned yet." },
  { value: "active", label: "Active", hint: "Work being planned, done or checked." },
  { value: "done", label: "Done", hint: "Finished work waiting to be closed out." },
  { value: "complete", label: "Complete", hint: "Closed work that needs nothing more." },
];

export const isFinished = (g: StatusGroup) => g === "done" || g === "complete";

export const STATUS_COLORS = [
  "#9ca3af",
  "#6b7280",
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#eab308",
  "#22c55e",
  "#16a34a",
  "#06b6d4",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
];

export const PRIORITY: { value: TaskPriority; label: string; color: string }[] = [
  { value: "urgent", label: "Urgent", color: "#ef4444" },
  { value: "high", label: "High", color: "#f59e0b" },
  { value: "medium", label: "Medium", color: "#3b82f6" },
  { value: "low", label: "Low", color: "#9ca3af" },
];

export const priorityOf = (p: TaskPriority) => PRIORITY.find((x) => x.value === p)!;

export const PROJECT_COLORS = [
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#f59e0b",
  "#10b981",
  "#06b6d4",
  "#ef4444",
];

/** A due date as a short label and how urgent it is for a task that is not finished. */
export function dueLabel(
  t: Pick<Task, "dueDate" | "statusGroup">,
): { text: string; late: boolean; state: "late" | "today" | "soon" | "later" } | null {
  if (!t.dueDate) return null;
  const d = new Date(`${t.dueDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((d.getTime() - today.getTime()) / 864e5);
  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const open = !isFinished(t.statusGroup);
  if (open && days < 0) return { text: `${date} (${-days}d late)`, late: true, state: "late" };
  if (open && days === 0) return { text: "Today", late: false, state: "today" };
  if (open && days === 1) return { text: "Tomorrow", late: false, state: "soon" };
  return { text: date, late: false, state: "later" };
}
