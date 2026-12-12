/** Thin client for the booq REST API, authenticated with a workspace API key (`booq_…`). */

import { AsyncLocalStorage } from "node:async_hooks";

const keys = new AsyncLocalStorage<string>();
/** Runs fn so every booq call inside uses this key (HTTP mode: one key per caller). */
export const withKey = <T>(key: string, fn: () => T) => keys.run(key, fn);

const base = () => (process.env.BOOQ_API_URL ?? "http://localhost:3400/api").replace(/\/$/, "");

export class BooqError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const key = keys.getStore() ?? process.env.BOOQ_API_KEY;
  if (!key) throw new BooqError(0, "BOOQ_API_KEY is not set. Create a key in booq under Settings, API keys.");
  let res: Response;
  try {
    res = await fetch(`${base()}${path}`, {
      method,
      headers: { authorization: `Bearer ${key}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      // Script and storyboard generation call an AI provider and can take a while.
      signal: AbortSignal.timeout(180_000),
    });
  } catch {
    throw new BooqError(0, `Could not reach booq at ${base()}. Is the backend running?`);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: any;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = undefined;
  }
  if (!res.ok) throw new BooqError(res.status, data?.detail ?? data?.title ?? data?.message ?? `booq answered ${res.status}.`);
  return data as T;
}

type ShortRef = { id: string; displayId: string };

/** Accepts the internal id or the display id such as S-101. */
export async function resolveShort(ref: string): Promise<string> {
  if (!/^S-\d+$/i.test(ref)) return ref;
  const list = await api<{ data: ShortRef[] }>("GET", "/shorts?limit=200");
  const hit = list.data.find((s) => s.displayId.toLowerCase() === ref.toLowerCase());
  if (!hit) throw new BooqError(404, `No short ${ref} in this workspace.`);
  return hit.id;
}

export async function resolveJob(ref: string): Promise<string> {
  if (!/^JOB-\d+$/i.test(ref)) return ref;
  const list = await api<{ data: { id: string; displayId: string }[] }>("GET", "/jobs?limit=200");
  const hit = list.data.find((j) => j.displayId.toLowerCase() === ref.toLowerCase());
  if (!hit) throw new BooqError(404, `No job ${ref} in this workspace.`);
  return hit.id;
}

/** Sends a video file to booq as multipart form data. */
export async function upload<T = unknown>(path: string, form: FormData): Promise<T> {
  const key = keys.getStore() ?? process.env.BOOQ_API_KEY;
  if (!key) throw new BooqError(0, "BOOQ_API_KEY is not set. Create a key in booq under Settings, API keys.");
  let res: Response;
  try {
    res = await fetch(`${base()}${path}`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(600_000) });
  } catch {
    throw new BooqError(0, `Could not reach booq at ${base()}. Is the backend running?`);
  }
  const data: any = await res.json().catch(() => undefined);
  if (!res.ok) throw new BooqError(res.status, data?.detail ?? data?.title ?? data?.message ?? `booq answered ${res.status}.`);
  return data as T;
}
