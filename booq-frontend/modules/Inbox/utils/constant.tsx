import { type InboxTag } from "@/lib/api/types";

export const TAG_TONE: Record<InboxTag, "blue" | "violet" | "amber" | "green" | "red"> = {
  Question: "blue",
  Idea: "violet",
  "Brand deal": "amber",
  Praise: "green",
  "Needs a human": "red",
};

export const TAG_LABEL: Record<InboxTag, string> = {
  Question: "Pertanyaan",
  Idea: "Ide",
  "Brand deal": "Kerja sama",
  Praise: "Pujian",
  "Needs a human": "Butuh manusia",
};

export const FILTERS = ["all", "unread", "done"] as const;
