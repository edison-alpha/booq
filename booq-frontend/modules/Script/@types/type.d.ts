import { ScriptBeat } from "@/lib/api/types";

export type Comment = {
  a: string;
  on: string;
  w: string;
  t: string;
  fix?: [number, string];
  done?: boolean;
};

export type Version = { v: number; by: string; w: string; beats: ScriptBeat[] };
