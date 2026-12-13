import { db } from "../lib/db/client.ts";
import type { Row } from "../lib/db/client.ts";
import { requireAuth, requireRole, type Auth } from "../lib/auth.ts";
import { invalid, notFound } from "../lib/errors.ts";
import type { Role } from "@booq/api-types";

/** Elysia's handler context, narrowed to the parts the routes read. */
export type Ctx = { body: any; query: Record<string, string | undefined>; params: Record<string, string>; request: Request };

/** Wraps a handler so it only runs for a signed-in caller, optionally with a minimum role. */
/** Reads the body ourselves: Elysia only parses it for handlers that destructure `body`, and these take one generic context. */
async function bodyOf(request: Request): Promise<unknown> {
  if (request.method === "GET" || request.method === "HEAD") return undefined;
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("json")) {
      const text = await request.text();
      return text.trim() ? JSON.parse(text) : undefined;
    }
    if (type.includes("multipart") || type.includes("urlencoded")) return Object.fromEntries(await request.formData());
  } catch {
    throw invalid("The request body could not be read.");
  }
  return undefined;
}

export const guarded =
  <R>(fn: (c: Ctx, a: Auth) => R | Promise<R>, min?: Role, action = "do this") =>
  async (c: any) => {
    const request: Request = c.request;
    const a = await requireAuth(request);
    if (min) requireRole(a, min, action);
    const query = Object.fromEntries(new URL(request.url).searchParams) as Record<string, string | undefined>;
    return fn({ body: await bodyOf(request), query, params: c.params ?? {}, request }, a);
  };

export const q = async <T extends Row = Row>(sql: string, params: unknown[] = []) => (await db()).query<T>(sql, params);

export async function one<T extends Row = Row>(sql: string, params: unknown[], what: string): Promise<T> {
  const [r] = await q<T>(sql, params);
  if (!r) throw notFound(what);
  return r;
}

export const json = (v: unknown) => JSON.stringify(v);

/** A short that belongs to the caller's workspace, or a 404. */
export const ownShort = (id: string, workspaceId: string) =>
  one<{ id: string; title: string; stage: string; length_sec: number; platforms: string[]; series: string | null; notes: string }>(
    "select id, title, stage, length_sec, platforms, series, notes from shorts where id = $1 and workspace_id = $2 and deleted_at is null",
    [id, workspaceId],
    "Short",
  );

export async function workspaceOf(id: string) {
  return one<{ id: string; name: string; brand_voice: string; language: string; timezone: string }>(
    "select id, name, brand_voice, language, timezone from workspaces where id = $1",
    [id],
    "Workspace",
  );
}

export async function notify(workspaceId: string, n: { title: string; detail?: string; kind: "Mentions" | "Jobs" | "Accounts" | "Tasks" | "Events"; href?: string }) {
  await q("insert into notifications (id, workspace_id, title, detail, kind, href) values ($1,$2,$3,$4,$5,$6)", [
    crypto.randomUUID(),
    workspaceId,
    n.title,
    n.detail ?? "",
    n.kind,
    n.href ?? "",
  ]);
}

/** Next display id such as S-101 or JOB-1001, taken atomically from the workspace counter. */
export async function nextDisplay(workspaceId: string, kind: "short" | "job"): Promise<string> {
  const col = kind === "short" ? "short_seq" : "job_seq";
  const [r] = await q<{ n: number }>(`update workspaces set ${col} = ${col} + 1 where id = $1 returning ${col} as n`, [workspaceId]);
  return `${kind === "short" ? "S" : "JOB"}-${r!.n}`;
}
