import { mockEnabled, mockRequest } from "@/lib/mock/core";
import "@/lib/mock";
import { ApiError } from "./error";

export { ApiError };
import type { Problem } from "./types";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3400";

export const signInUrl = () => `${BASE}/api/auth/google/start`;

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (mockEnabled()) return mockRequest<T>(path, init);
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      ...init,
      credentials: "include",
      headers: { "content-type": "application/json", ...init.headers },
    });
  } catch {
    throw new ApiError(0, "network.unreachable", "Cannot reach the booq server.");
  }
  if (!res.ok) {
    const p = (await res.json().catch(() => null)) as Problem | null;
    throw new ApiError(res.status, p?.code ?? "unknown", p?.detail ?? p?.title ?? `Request failed (${res.status}).`);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
