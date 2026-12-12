import { ApiError } from "@/lib/api/error";

/**
 * Mock API. Every module registers handlers against the same REST paths the real backend will serve,
 * so switching NEXT_PUBLIC_MOCK=0 later replaces this layer without touching a page.
 */
export type Ctx = {
  method: string;
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
};
export type Handler = (ctx: Ctx) => unknown | Promise<unknown>;

type Entry = { method: string; re: RegExp; keys: string[]; handler: Handler };
const routes: Entry[] = [];

export function route(method: string, pattern: string, handler: Handler) {
  const keys: string[] = [];
  const re = new RegExp(
    "^" +
      pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/:(\w+)/g, (_m, k: string) => {
        keys.push(k);
        return "([^/:]+)";
      }) +
      "$",
  );
  routes.push({ method, re, keys, handler });
}

/** Mock data is on in development unless NEXT_PUBLIC_MOCK=0. A production build never mocks unless NEXT_PUBLIC_MOCK=1 asks for it. */
export const mockEnabled = () =>
  process.env.NEXT_PUBLIC_MOCK === "1" ||
  (process.env.NEXT_PUBLIC_MOCK !== "0" && process.env.NODE_ENV !== "production");

export const fail = (status: number, code: string, message: string) =>
  new ApiError(status, code, message);
export const conflict = (code: string, message: string) => fail(409, code, message);

export async function mockRequest<T>(path: string, init: RequestInit): Promise<T> {
  await ensureLoaded();
  const method = (init.method ?? "GET").toUpperCase();
  const url = new URL(path, "http://mock");
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = r.re.exec(url.pathname);
    if (!m) continue;
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    await new Promise((res) => setTimeout(res, 120 + Math.random() * 180));
    const out = await r.handler({
      method,
      path: url.pathname,
      params,
      query: url.searchParams,
      body,
    });
    persist();
    return structuredClone(out) as T;
  }
  throw fail(404, "not_found", `No mock endpoint for: ${method} ${url.pathname}`);
}

/* ---------- state ---------- */

const KEY = "booq.mock.v4";
export const state: Record<string, unknown> = {};
const seeds: (() => Record<string, unknown>)[] = [];
let loaded = false;

/** A module adds its seed here; the data is created once and then kept in localStorage. */
export function seed(fn: () => Record<string, unknown>) {
  seeds.push(fn);
}

async function ensureLoaded() {
  if (loaded) return;
  loaded = true;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) Object.assign(state, JSON.parse(saved));
  } catch {
    // Storage may be unavailable; the mock then starts from the seed on every load.
  }
  // Collections added after a visitor's data was saved still get their seed.
  for (const s of seeds) for (const [k, v] of Object.entries(s())) if (!(k in state)) state[k] = v;
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Quota or private mode: changes last until reload.
  }
}

export function resetMock() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing stored to clear.
  }
  location.reload();
}

export const col = <T>(name: string): T[] => (state[name] ??= []) as T[];
export const uid = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();
export const daysFromNow = (d: number, hour = 0, min = 0) => {
  const x = new Date();
  x.setDate(x.getDate() + d);
  x.setHours(hour, min, 0, 0);
  return x.toISOString();
};
export const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

export function nextSeq(
  key: "short" | "job" | "post" | "asset" | "account" | "channel" | "message" | "note",
) {
  const seq = (state.seq ??= {}) as Record<string, number>;
  return ++seq[key];
}

export function page<T>(items: T[], query: URLSearchParams) {
  const limit = Math.min(Number(query.get("limit") ?? 50), 200);
  return { data: items.slice(0, limit), nextCursor: items.length > limit ? String(limit) : null };
}
