import { Logo } from "@/components/icon/logo";

/** The five steps of one video, in the order they are done. */
export const STEPS = [
  { id: "Draft", label: "Script" },
  { id: "References", label: "References" },
  { id: "Storyboard", label: "Storyboard" },
  { id: "Audio", label: "Audio" },
  { id: "Produce", label: "Produce" },
] as const;
export type Step = (typeof STEPS)[number]["id"];

/** Views inside the Script step. */
export const SCRIPT_VIEWS = ["Draft", "Versions", "Comments"] as const;

export const TABS = [...SCRIPT_VIEWS, "References", "Storyboard", "Audio", "Produce"] as const;

export const LENGTHS = ["15s", "30s", "45s", "60s"];

export const TONES = [
  "Calm expert, a little funny",
  "Friendly, Indonesian",
  "Funny, Gen Z",
  "Formal",
];

export const MODELS: [string, "Claude" | "OpenAI" | "Gemini", string][] = [
  ["Claude Opus", "Claude", "Best for voice and structure"],
  ["GPT-5", "OpenAI", "Fast, good at hooks"],
  ["Gemini 2.5 Pro", "Gemini", "Long context, good with sources"],
];

export const SHOT_RANGES = [
  [1, 2],
  [3, 5],
  [6, 9],
  [10, 12],
  [13, 14],
];

export const QUICK = [
  "Shorter",
  "Translate to English",
  "Make the hook a question",
  "More playful",
];

export const SOURCES: [Parameters<typeof Logo>[0]["name"], string][] = [
  ["Notion", "Reptile care notes"],
  ["GoogleDrive", "Bia brand voice.pdf"],
  ["YouTube", "Top 5 comments this week"],
];

export const field = "flex flex-col gap-2";

export const label = "text-xs font-medium text-t3";
