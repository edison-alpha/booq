import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { AppError, problem } from "./lib/errors.ts";
import { env } from "./lib/env.ts";
import { authRoutes } from "./routes/auth.ts";
import { connectRoutes } from "./routes/connect.ts";
import { growthRoutes } from "./routes/growth.ts";
import { eventRoutes } from "./routes/events.ts";
import { hermesRoutes } from "./routes/hermes.ts";
import { integrationsRoutes } from "./routes/integrations.ts";
import { jobsRoutes } from "./routes/jobs.ts";
import { agentRoutes } from "./routes/agent.ts";
import { contentRoutes } from "./routes/content.ts";
import { postsRoutes } from "./routes/posts.ts";
import { projectRoutes } from "./routes/projects.ts";
import { spaceRoutes } from "./routes/spaces.ts";
import { workspaceRoutes } from "./routes/workspace.ts";
import { studioRoutes } from "./routes/studio.ts";
import { shortsRoutes } from "./routes/shorts.ts";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function problemResponse(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/problem+json" } });
}

export function buildApp() {
  const app = new Elysia({ prefix: "/api" })
    .use(cors({ origin: env().appOrigins, credentials: true, allowedHeaders: ["content-type", "idempotency-key", "x-workspace", "authorization"] }))
    .onRequest(({ request }) => {
      // Cookie sessions are only trusted from the app's own origin; API keys carry no cookie, so they skip this.
      if (!MUTATING.has(request.method)) return;
      const origin = request.headers.get("origin");
      if (origin && !env().appOrigins.includes(origin) && !request.headers.get("authorization")) {
        const e = new AppError(403, "auth.bad_origin", "Request origin is not allowed.");
        return problemResponse(e.status, problem(e).body);
      }
    })
    .onError(({ error, code }) => {
      if (code === "NOT_FOUND") return problemResponse(404, problem(new AppError(404, "not_found", "Route not found.")).body);
      if (code === "PARSE" || code === "VALIDATION") return problemResponse(400, problem(new AppError(400, "input.invalid", "Invalid request body.")).body);
      const p = problem(error);
      return problemResponse(p.status, p.body);
    });
  authRoutes(app);
  shortsRoutes(app);
  jobsRoutes(app);
  studioRoutes(app);
  postsRoutes(app);
  workspaceRoutes(app);
  projectRoutes(app);
  spaceRoutes(app);
  contentRoutes(app);
  agentRoutes(app);
  hermesRoutes(app);
  integrationsRoutes(app);
  connectRoutes(app);
  eventRoutes(app);
  growthRoutes(app);
  return app;
}

export type App = ReturnType<typeof buildApp>;
