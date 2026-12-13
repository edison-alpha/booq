import type { Task, TaskPublication } from "@/lib/api/types";

/** The platforms a task is live on. */
export const livePlatforms = (t: Pick<Task, "publications">): TaskPublication[] =>
  t.publications.filter((p) => p.state === "published");

/** Every topic and tag in use, most used first, so pickers offer what the project already has. */
export function vocabulary(tasks: Pick<Task, "topic" | "labels">[]) {
  const count = (words: string[]) => {
    const n = new Map<string, number>();
    for (const w of words) n.set(w, (n.get(w) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([w]) => w);
  };
  return {
    topics: count(tasks.map((t) => t.topic).filter(Boolean)),
    tags: count(tasks.flatMap((t) => t.labels)),
  };
}
