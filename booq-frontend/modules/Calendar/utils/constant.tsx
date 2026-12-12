import { type PostStatus } from "@/lib/api/types";

export const VIEWS = ["month", "week", "list"] as const;

export const WEEK = { weekStartsOn: 1 } as const;

export const POST_STATUS: Record<
  PostStatus,
  { label: string; tone: "blue" | "green" | "amber" | "red" | "gray"; bar: string }
> = {
  scheduled: { label: "Scheduled", tone: "blue", bar: "bg-blue/20 text-blue2" },
  published: { label: "Published", tone: "green", bar: "bg-green/20 text-green" },
  needs_approval: { label: "Needs approval", tone: "amber", bar: "bg-amber/20 text-amber" },
  failed: { label: "Failed", tone: "red", bar: "bg-red/20 text-red" },
  canceled: { label: "Canceled", tone: "gray", bar: "bg-s3 text-t2" },
};

export const VIEW_OPTIONS = [
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
  { value: "list", label: "List" },
] as const;
