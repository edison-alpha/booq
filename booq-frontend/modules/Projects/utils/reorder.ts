import { pointerWithin, type CollisionDetection } from "@dnd-kit/core";
import type { Task } from "@/lib/api/types";

/** Prefers the task under the pointer over the group or column that holds it. */
export const taskFirst: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const rows = hits.filter((h) => String(h.id).startsWith("t:"));
  return rows.length ? rows : hits;
};

/**
 * Where a dragged task lands. Dropping on a task puts it next to that task, dropping on a group
 * or column puts it at the end. Positions are numbers, so a task slots between its neighbours
 * without renumbering the others. Returns null when nothing would change.
 */
export function placeTask(
  overId: string,
  dragged: Task,
  all: Task[],
  reorder: boolean,
): { status: string; position: number } | null {
  const target = overId.startsWith("t:") ? all.find((t) => t.id === overId.slice(2)) : undefined;
  if (target?.id === dragged.id) return null;
  const status = target ? target.status : overId.replace(/^g:/, "");
  const siblings = all
    .filter((t) => t.status === status && t.id !== dragged.id)
    .sort((a, b) => a.position - b.position);
  if (!target || !reorder) {
    if (status === dragged.status) return null;
    return { status, position: (siblings.at(-1)?.position ?? 0) + 1 };
  }
  const at = siblings.findIndex((t) => t.id === target.id);
  const after = dragged.status === status && dragged.position < target.position;
  const index = after ? at + 1 : at;
  const prev = siblings[index - 1];
  const next = siblings[index];
  const position =
    prev && next
      ? (prev.position + next.position) / 2
      : prev
        ? prev.position + 1
        : next
          ? next.position - 1
          : 1;
  if (status === dragged.status && position === dragged.position) return null;
  return { status, position };
}
