import { type ScriptBeat } from "@/lib/api/types";

/** 45 becomes "45 sec", 120 becomes "2 min", 90 becomes "1 min 30 sec". */
export const lengthLabel = (sec: number) =>
  sec < 60 ? `${sec} sec` : `${Math.floor(sec / 60)} min${sec % 60 ? ` ${sec % 60} sec` : ""}`;

export const wordsOf = (b: ScriptBeat[]) =>
  b.reduce((n, x) => n + x.text.split(/\s+/).filter(Boolean).length, 0);
