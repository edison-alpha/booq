import type { Provider } from "@/modules/Agent/@types/type";

export const STARTERS = [
  ["Find ideas from comments", "Read this week's comments and suggest 5 shorts"],
  ["Plan next week", "Fill empty days on the calendar with shorts from Ideas"],
  ["Fix failed jobs", "Look at failed renders and retry the ones that can be fixed"],
  ["Reply to comments", "Draft replies for unread comments"],
] as const;

export const MODES = ["Auto", "Plan first", "Ask before each step"] as const;

export const MODELS = {
  Claude: ["Claude Opus", "Claude Sonnet", "Claude Haiku"],
  OpenAI: ["GPT-5", "GPT-5 mini", "GPT-4.1"],
  Gemini: ["Gemini 2.5 Pro", "Gemini 2.5 Flash"],
} as const;

export const PROVIDERS = Object.keys(MODELS) as Provider[];

export const EFFORTS = ["Low", "Medium", "High"] as const;
