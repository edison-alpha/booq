import type { AnyElysia } from "elysia";
import { clearedSession, googleCallback, googleStart, requireAuth } from "../lib/auth.ts";
import { db } from "../lib/db/client.ts";

export function authRoutes(app: AnyElysia) {
  app.get("/health", async () => {
    await (await db()).query("select 1");
    return { ok: true };
  });
  app.get("/auth/google/start", ({ request }: any) => googleStart(request));
  app.get("/auth/google/callback", ({ request }: any) => googleCallback(request));
  app.post("/auth/logout", () => new Response(null, { status: 204, headers: { "set-cookie": clearedSession() } }));
  app.get("/me", async ({ request }: any) => (await requireAuth(request)).user);
}
