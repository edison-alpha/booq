import type { ReviewStatus } from "@/lib/api/types";
import { C } from "@/lib/pipeline-meta";

export const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

export const clock = (ms: number) => {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

export const REVIEW_LABEL: Record<ReviewStatus, { label: string; color: string }> = {
  draft: { label: "Draft", color: C.gray },
  in_review: { label: "In review", color: C.amber },
  approved: { label: "Approved", color: C.green },
};

export const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
