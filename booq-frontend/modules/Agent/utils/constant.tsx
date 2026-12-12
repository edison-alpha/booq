import type { Provider } from "@/modules/Agent/@types/type";

export const STARTERS = [
  ["What is open today", "List my open tasks and tell me which to do first"],
  [
    "Add a task",
    "Create a task in the Content Pipeline project: review the latest video, high priority, assign it to me",
  ],
  ["Review a video", "Open the task with the newest video, review it and list what to fix"],
  ["Turn a review into tasks", "Read the last video review and create one task per issue"],
] as const;

export const MODES = ["Auto", "Plan first", "Ask before each step"] as const;

export const MODELS = {
  Claude: ["Claude Opus", "Claude Sonnet", "Claude Haiku"],
  OpenAI: ["GPT-5", "GPT-5 mini", "GPT-4.1"],
  Gemini: ["Gemini 2.5 Pro", "Gemini 2.5 Flash"],
} as const;

export const PROVIDERS = Object.keys(MODELS) as Provider[];

export const EFFORTS = ["Low", "Medium", "High"] as const;
