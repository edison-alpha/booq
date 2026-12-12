import { type CSSProperties } from "react";
import type { Tone } from "@/components/@types/type";

export const TONE: Record<Tone, string> = {
  gray: "var(--t3)",
  blue: "var(--color-blue2)",
  green: "var(--color-green)",
  amber: "var(--color-amber)",
  red: "var(--color-red)",
  cyan: "var(--color-cyan)",
  violet: "var(--color-violet)",
  pink: "var(--color-pink)",
};

export const toneColor = (t: Tone) => TONE[t];

export const toneStyle = (t: Tone): CSSProperties => ({ ["--c" as string]: TONE[t] });
