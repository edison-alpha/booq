import { type ScriptBeat } from "@/lib/api/types";

export const wordsOf = (b: ScriptBeat[]) =>
  b.reduce((n, x) => n + x.text.split(/\s+/).filter(Boolean).length, 0);
