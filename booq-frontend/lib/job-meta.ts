import type { Job, JobStatus } from "@/lib/api/types";

export type Tone = "gray" | "blue" | "amber" | "red" | "green";

export const JOB_STATUS: Record<JobStatus, { label: string; tone: Tone }> = {
  queued: { label: "Queued", tone: "gray" },
  running: { label: "Running", tone: "blue" },
  waiting_provider: { label: "Waiting for provider", tone: "blue" },
  paused: { label: "Dijeda", tone: "amber" },
  waiting_approval: { label: "Waiting for approval", tone: "amber" },
  needs_revision: { label: "Needs revision", tone: "amber" },
  failed: { label: "Failed", tone: "red" },
  canceled: { label: "Canceled", tone: "gray" },
  done: { label: "Done", tone: "green" },
};

export const JOB_TYPE: Record<Job["type"], string> = {
  create_video: "Create video",
  re_render: "Re-render",
  voice_over: "Voice-over",
  captions: "Caption",
  thumbnail: "Thumbnail",
  publish: "Publish",
  script_generate: "Script",
  research: "Research",
  inbox_sync: "Inbox sync",
  export: "Ekspor",
};

export const ACTIVE_STATUSES: JobStatus[] = ["queued", "running", "waiting_provider", "paused"];

export function relative(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  return `${Math.round(mins / 1440)}d ago`;
}
