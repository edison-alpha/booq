import { toast } from "sonner";
import type { Job } from "@/lib/api/types";
import { ACTIVE, STATUS, TYPE } from "@/modules/Jobs/utils/constant";

export function relative(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}

export function jobStats(jobs: Job[]) {
  const finished = jobs.filter((j) => j.status === "done" || j.status === "failed");
  return {
    running: jobs.filter((j) => ACTIVE.includes(j.status)).length,
    revisions: jobs.filter((j) => j.revisionNo > 1).length,
    successRate: finished.length
      ? (finished.filter((j) => j.status === "done").length / finished.length) * 100
      : 0,
  };
}

export function exportJobsCsv(list: Job[]) {
  const head = ["id", "short", "type", "status", "progress", "revision", "updated"];
  const body = list.map((j) => [
    j.displayId,
    j.shortTitle ?? "",
    TYPE[j.type].label,
    STATUS[j.status].label,
    Math.round(j.progress * 100),
    j.revisionNo,
    j.updatedAt,
  ]);
  const csv = [head, ...body]
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "jobs.csv";
  a.click();
  URL.revokeObjectURL(a.href);
  toast.success("Exported jobs.csv.");
}
