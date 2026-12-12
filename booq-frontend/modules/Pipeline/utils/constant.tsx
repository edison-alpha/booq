import { z } from "zod";
import { PLATFORMS, SHORT_LENGTHS, type ShortLength, type Stage } from "@/lib/api/types";

export const RULES = [
  {
    id: "ready",
    title: "Move to Ready to post when the render finishes",
    detail: "Stage moves automatically after a job completes.",
  },
  {
    id: "caption",
    title: "Write captions when a short is ready",
    detail: "Claude drafts one caption per platform from the script.",
  },
  {
    id: "approval",
    title: "Ask me before publishing",
    detail: "Posts wait in Needs approval until you approve them.",
  },
  {
    id: "digest",
    title: "Send a weekly digest on Monday",
    detail: "Views, top short, and what is scheduled.",
  },
];

export const schema = z.object({
  title: z.string().trim().min(1, "A title is required."),
  platforms: z.array(z.enum(PLATFORMS)).min(1, "Pick at least one platform."),
  lengthSec: z.custom<ShortLength>(
    (v) => (SHORT_LENGTHS as readonly number[]).includes(v as number),
    "Pick a length.",
  ),
  generateScript: z.boolean(),
});

export const STAGE_TONE = {
  Ideas: "gray",
  Scripting: "violet",
  Producing: "blue",
  "Needs revision": "amber",
  "Ready to post": "cyan",
  Scheduled: "blue",
  Published: "green",
} as const;

export const POST_STATUS = {
  scheduled: ["Scheduled", "blue"],
  published: ["Published", "green"],
  needs_approval: ["Needs approval", "amber"],
  failed: ["Failed", "red"],
  canceled: ["Canceled", "gray"],
} as const;

export const NEXT: Partial<
  Record<
    Stage,
    {
      label: string;
      icon: "script" | "film" | "jobs" | "refresh" | "check" | "send" | "chart";
      to: Stage | "job" | "composer" | "analytics";
    }
  >
> = {
  Ideas: { label: "Tulis script", icon: "script", to: "Scripting" },
  Scripting: { label: "Start video job", icon: "film", to: "Producing" },
  Producing: { label: "Open job", icon: "jobs", to: "job" },
  "Needs revision": { label: "Open job", icon: "refresh", to: "job" },
  "Ready to post": { label: "Approve and schedule", icon: "check", to: "composer" },
  Scheduled: { label: "View calendar", icon: "send", to: "composer" },
  Published: { label: "View analytics", icon: "chart", to: "analytics" },
};

export const VIEWS = ["board", "list", "timeline"] as const;

export const GROUPS = ["Stage", "Series", "Owner"] as const;

export const SHOW_IMG: Stage[] = ["Producing", "Needs revision", "Ready to post", "Published"];

export const VIEW_OPTIONS = [
  { value: "board", label: "Board" },
  { value: "list", label: "List" },
  { value: "timeline", label: "Timeline" },
] as const;

export const VIEW_HINT: Record<(typeof VIEWS)[number], string> = {
  board: "Drag a card to move it, or open it to continue in the right studio.",
  list: "List view groups them by stage.",
  timeline: "Timeline shows when each short is due.",
};
