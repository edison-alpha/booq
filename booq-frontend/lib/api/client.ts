import { mockEnabled, mockRequest } from "@/lib/mock/core";
import "@/lib/mock";
import { ApiError } from "./error";
import { useUi } from "@/lib/stores/ui-store";

export { ApiError };
import type { Problem } from "./types";

/** Only the origin counts: a value pasted with a path such as /api/auth/google/callback would break every request. */
export const API_BASE = (() => {
  const raw = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3400";
  try {
    return new URL(raw).origin;
  } catch {
    return raw.replace(/\/+$/, "");
  }
})();
const BASE = API_BASE;

/** The server sends people back to the page that started sign-in, when it is on its allowed list. */
export const signInUrl = () =>
  `${BASE}/api/auth/google/start${typeof window === "undefined" ? "" : `?app=${encodeURIComponent(window.location.origin)}`}`;

const TOKEN_KEY = "booq_token";
/** Fallback for browsers that drop the API's cross-site cookie (local development). */
export const setToken = (t: string | null) => {
  if (typeof window === "undefined") return;
  if (t) localStorage.setItem(TOKEN_KEY, t);
  else localStorage.removeItem(TOKEN_KEY);
};
const getToken = () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY));

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (mockEnabled()) return mockRequest<T>(path, init);
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      ...init,
      credentials: "include",
      headers: {
        ...(init.body instanceof FormData ? {} : { "content-type": "application/json" }),
        ...(getToken() ? { authorization: `Bearer ${getToken()}` } : {}),
        ...(useUi.getState().workspaceId ? { "x-workspace": useUi.getState().workspaceId! } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(0, "network.unreachable", "Cannot reach the booq server.");
  }
  if (!res.ok) {
    const p = (await res.json().catch(() => null)) as Problem | null;
    throw new ApiError(
      res.status,
      p?.code ?? "unknown",
      p?.detail ?? p?.title ?? `Request failed (${res.status}).`,
    );
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
