import { z } from "zod";
import {
  REVISION_SCOPES,
  type Job,
  type JobStatus,
  type JobStep,
  type RevisionScope,
} from "@/lib/api/types";
import type { Tone } from "@/modules/Jobs/@types/type";

export const STEP_TONE: Record<JobStep["status"], string> = {
  done: "bg-green text-white",
  running: "bg-blue text-white",
  failed: "bg-red text-white",
  waiting: "bg-amber text-black",
  pending: "bg-s3 text-t3",
};

export const schema = z.object({
  scope: z.enum(REVISION_SCOPES.map((s) => s.id) as [RevisionScope, ...RevisionScope[]]),
  instruction: z.string().trim().min(3, "Describe what needs to change."),
});

export const TABS = [
  { id: "all", label: "All", match: null },
  { id: "running", label: "Running", match: ["queued", "running", "waiting_provider", "paused"] },
  { id: "review", label: "Needs revision", match: ["needs_revision", "waiting_approval"] },
  { id: "failed", label: "Failed", match: ["failed"] },
  { id: "done", label: "Done", match: ["done", "canceled"] },
] as const satisfies readonly { id: string; label: string; match: readonly JobStatus[] | null }[];

export const STATUS: Record<JobStatus, { label: string; tone: Tone }> = {
  queued: { label: "Queued", tone: "gray" },
  running: { label: "Rendering", tone: "blue" },
  waiting_provider: { label: "Waiting for provider", tone: "blue" },
  paused: { label: "Paused", tone: "amber" },
  waiting_approval: { label: "Waiting approval", tone: "amber" },
  needs_revision: { label: "Needs revision", tone: "amber" },
  failed: { label: "Failed", tone: "red" },
  canceled: { label: "Canceled", tone: "gray" },
  done: { label: "Done", tone: "green" },
};

export const TYPE: Record<
  Job["type"],
  { label: string; tone: "blue" | "violet" | "green" | "amber" | "cyan" | "pink" | "gray" }
> = {
  create_video: { label: "Create video", tone: "blue" },
  re_render: { label: "Re-render", tone: "violet" },
  voice_over: { label: "Voice-over", tone: "amber" },
  captions: { label: "Captions", tone: "cyan" },
  thumbnail: { label: "Thumbnail", tone: "pink" },
  publish: { label: "Publish", tone: "green" },
  script_generate: { label: "Script", tone: "gray" },
  research: { label: "Research", tone: "gray" },
  inbox_sync: { label: "Inbox sync", tone: "gray" },
  export: { label: "Export", tone: "gray" },
};

export const ACTIVE: JobStatus[] = ["queued", "running", "waiting_provider", "paused"];

export const PAGE = 9;

export const RANGES = { "Last 24 hours": 1, "Last 7 days": 7, "Last 30 days": 30 } as const;

export const VIEWS = ["list", "board"] as const;

export const ALL_TYPES = "All types";

export const ALL_PLATFORMS = "All platforms";

export const COLS: { label: string; statuses: JobStatus[]; color: string }[] = [
  { label: "Queued", statuses: ["queued", "waiting_provider", "paused"], color: "var(--t3)" },
  { label: "Running", statuses: ["running"], color: "var(--color-blue2)" },
  { label: "Needs revision", statuses: ["needs_revision"], color: "var(--color-amber)" },
  { label: "Waiting approval", statuses: ["waiting_approval"], color: "var(--color-violet)" },
  { label: "Failed", statuses: ["failed"], color: "var(--color-red)" },
  { label: "Done", statuses: ["done", "canceled"], color: "var(--color-green)" },
];
