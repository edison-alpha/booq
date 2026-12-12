import type { Platform } from "@/lib/api/types";

export const LIMIT: Partial<Record<Platform, number>> = { X: 280, Threads: 500 };

export const SOUNDS = [
  "Original audio · Little Explorer",
  "Trending: Terrarium Lights",
  "No music",
];

export const WATCH = ["Everyone", "Followers", "Only me"];

export const TIMES = ["09:00", "12:00", "12:30", "18:00", "19:00", "20:30", "21:00"];

export const BEST: [string, number][] = [
  ["19:00", 1],
  ["20:30", 1],
  ["12:00", 2],
];
