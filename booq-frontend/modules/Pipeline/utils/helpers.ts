import { format, isToday, isTomorrow, isPast, startOfDay } from "date-fns";
import type { Short, ShortDetail } from "@/lib/api/types";

export function liveText(s: ShortDetail) {
  if (s.scheduledAt)
    return `Goes live ${new Date(s.scheduledAt).toLocaleString("en-US", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
  if (s.dueDate)
    return `Due ${new Date(s.dueDate).toLocaleDateString("en-US", { day: "numeric", month: "short" })}`;
  return "Tanpa tenggat";
}

export const compact = (n: number) =>
  Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

export function dueText(s: Short) {
  if (!s.dueDate) return "No date";
  const d = new Date(s.dueDate);
  if (isToday(d)) return "Today";
  if (isTomorrow(d)) return "Tomorrow";
  if (isPast(startOfDay(d)) && !["Published", "Scheduled"].includes(s.stage))
    return `Overdue · ${format(d, "MMM d")}`;
  return format(d, "MMM d");
}
