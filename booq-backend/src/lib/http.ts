import type { z } from "zod";
import { invalid } from "./errors.ts";
import type { Page } from "@booq/api-types";

export const newId = () => crypto.randomUUID();

/** DELETE and other no-body answers. The client treats 204 as "nothing to parse". */
export const noContent = () => new Response(null, { status: 204 });

export function parse<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const r = schema.safeParse(body ?? {});
  if (r.success) return r.data;
  const first = r.error.issues[0];
  const where = first?.path.length ? `${first.path.join(".")}: ` : "";
  throw invalid(`${where}${first?.message ?? "Invalid input."}`);
}

/** Offset cursor. Fetch `limit + 1` rows and pass them here. */
export function pageOf<T>(rows: T[], query: Record<string, string | undefined>, fallback = 50): Page<T> {
  const limit = clampLimit(query.limit, fallback);
  const offset = Math.max(0, Number(query.cursor ?? 0) || 0);
  return { data: rows.slice(0, limit), nextCursor: rows.length > limit ? String(offset + limit) : null };
}

export function clampLimit(raw: string | undefined, fallback = 50) {
  const n = Number(raw ?? fallback);
  return Math.min(Math.max(1, Number.isFinite(n) ? n : fallback), 200);
}

export const offsetOf = (query: Record<string, string | undefined>) =>
  Math.max(0, Number(query.cursor ?? 0) || 0);

export const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : String(v));
export const isoOrNull = (v: unknown): string | null => (v == null ? null : iso(v));

/** Spoken seconds to m:ss, the format script beats use for their start time. */
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;
