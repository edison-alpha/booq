import type { Stage } from "@/lib/api/types";

/** Colors copied from the prototype so chips and dots read the same. */
export const C = {
  blue: "#3d7bff",
  cyan: "#22c1e6",
  pink: "#f0508c",
  violet: "#8b5cf6",
  amber: "#f5a524",
  green: "#33cc73",
  red: "#f04d4d",
  gray: "#8a8a8a",
  teal: "#2dd4bf",
} as const;

export const SERIES_COLOR: Record<string, string> = {
  "Reptile room": C.green,
  "Small pets": C.amber,
  Fish: C.blue,
  Birds: C.cyan,
  "Cat corner": C.pink,
  "Creator tips": C.violet,
  Dogs: C.teal,
  "Quick recipes": C.amber,
  "Test space": C.gray,
};

export const STAGE_COLOR: Record<Stage, string> = {
  Ideas: C.gray,
  Scripting: C.violet,
  Producing: C.blue,
  "Needs revision": C.amber,
  "Ready to post": C.cyan,
  Scheduled: C.blue,
  Published: C.green,
};

export const MODEL_LABEL: Record<string, string> = {
  Claude: "Claude",
  OpenAI: "GPT-5",
  GPT: "GPT-5",
  Gemini: "Gemini",
};
