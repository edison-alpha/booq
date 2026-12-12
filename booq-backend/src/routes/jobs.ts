import type { AnyElysia } from "elysia";
import { z } from "zod";
import { JOB_TYPES, REVISION_SCOPES } from "@booq/api-types";
import { conflict, invalid, notFound } from "../lib/errors.ts";
import { clampLimit, newId, offsetOf, pageOf, parse } from "../lib/http.ts";
import { assertReadyToProduce, enqueue, freshSteps, log } from "../lib/jobs.ts";
import * as map from "../lib/map.ts";
import { guarded, one, ownShort, q } from "./kit.ts";

const Create = z.object({
  type: z.enum(JOB_TYPES),
  shortId: z.string().optional(),
  engine: z.string().optional(),
});

const Revision = z.object({
  scope: z.enum(REVISION_SCOPES.map((s) => s.id) as [string, ...string[]]).default("full"),
  instruction: z.string().trim().min(1, "Describe what needs to change."),
});

const NEEDS_SHORT = new Set(["create_video", "re_render", "voice_over", "script_generate", "captions", "thumbnail", "publish"]);

async function detail(id: string, workspaceId: string) {
  const r = await one(`select ${map.JOB_COLS} from ${map.JOB_FROM} where j.id = $1 and j.workspace_id = $2`, [id, workspaceId], "Job");
  const revisions = await q("select id, version, instruction, author, status, created_at from job_revisions where job_id = $1 order by created_at desc, version desc", [id]);
  const logs = await q("select at, text from job_logs where job_id = $1 order by id desc limit 30", [id]);
  return map.jobDetail(r, revisions, logs);
}

export function jobsRoutes(app: AnyElysia) {
  app.get(
    "/jobs",
    guarded(async ({ query }, a) => {
      const limit = clampLimit(query.limit);
      const rows = await q(
        `select ${map.JOB_COLS} from ${map.JOB_FROM}
          where j.workspace_id = $1 and ($2::text is null or j.status = $2) and ($3::text is null or j.short_id = $3)
          order by j.updated_at desc limit $4 offset $5`,
        [a.workspaceId, query.status ?? null, query.shortId ?? null, limit + 1, offsetOf(query)],
      );
      return pageOf(rows.map(map.job), query);
    }),
  );

  app.get("/jobs/:id", guarded(({ params }, a) => detail(params.id, a.workspaceId)));

  app.post(
    "/jobs",
    guarded(
      async ({ body }, a) => {
        const v = parse(Create, body);
        if (NEEDS_SHORT.has(v.type) && !v.shortId) throw invalid("Choose a short for this job.");
        if (v.shortId) await ownShort(v.shortId, a.workspaceId);
        if ((v.type === "create_video" || v.type === "re_render") && v.shortId) {
          await assertReadyToProduce(v.shortId);
          const [running] = await q("select 1 from jobs where short_id = $1 and type in ('create_video','re_render') and status in ('queued','running','waiting_provider','paused')", [v.shortId]);
          if (running) throw conflict("job.already_running", "This short already has a render job in progress.");
          if (v.engine) await q("insert into produce_plans (short_id, engine) values ($1,$2) on conflict (short_id) do update set engine = excluded.engine", [v.shortId, v.engine]);
        }
        const id = await enqueue({ workspaceId: a.workspaceId, type: v.type, shortId: v.shortId ?? null, requestedBy: a.via === "api_key" ? "api" : "user", owner: a.user.name });
        return map.job(await one(`select ${map.JOB_COLS} from ${map.JOB_FROM} where j.id = $1`, [id], "Job"));
      },
      "Editor",
      "create jobs",
    ),
  );

  app.post(
    "/jobs/:id/revisions",
    guarded(
      async ({ params, body }, a) => {
        const v = parse(Revision, body);
        const j = await one<{ id: string; revision_no: number; progress: number; payload: object }>("select id, revision_no, progress, payload from jobs where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Job");
        const next = j.revision_no + 1;
        await q("insert into job_revisions (id, job_id, version, scope, instruction, author, status) values ($1,$2,$3,$4,$5,$6,'Pending')", [newId(), j.id, `v${next}`, v.scope, v.instruction, a.user.name]);
        await q(
          `update jobs set status = 'queued', revision_no = $2, progress = least(progress, 0.3), current_step = 'Queued · revision',
             payload = payload || $3::jsonb, error_code = null, error_detail = null, run_after = now(), updated_at = now() where id = $1`,
          [j.id, next, JSON.stringify({ scope: v.scope, instruction: v.instruction })],
        );
        await q("update shorts set stage = 'Producing', updated_at = now() where current_job_id = $1 and stage in ('Ready to post','Needs revision')", [j.id]);
        await log(j.id, `Revision v${next} requested: ${v.instruction}`);
        return detail(j.id, a.workspaceId);
      },
      "Editor",
      "request revisions",
    ),
  );

  // The client calls these as /jobs/<id>:retry and /jobs/<id>:cancel, so the action rides on the id segment.
  app.post(
    "/jobs/:id",
    guarded(
      async ({ params }, a) => {
        const [id, action] = params.id.split(":");
        if (!id || (action !== "retry" && action !== "cancel")) throw notFound("Job action");
        const j = await one<{ id: string; status: string; type: string }>("select id, status, type from jobs where id = $1 and workspace_id = $2", [id, a.workspaceId], "Job");
        if (action === "retry") {
          if (j.status !== "failed") throw conflict("job.invalid_transition", "Only failed jobs can be retried.");
          await q(
            `update jobs set status = 'queued', progress = 0, error_code = null, error_detail = null, current_step = 'Queued · retry',
               steps = $2::jsonb, run_after = now(), updated_at = now() where id = $1`,
            [j.id, JSON.stringify(freshSteps(j.type as never))],
          );
          await log(j.id, "Retried");
        } else {
          if (!["queued", "running", "paused", "waiting_provider"].includes(j.status)) throw conflict("job.invalid_transition", "This job is no longer running.");
          await q("update jobs set status = 'canceled', current_step = 'Canceled', updated_at = now() where id = $1", [j.id]);
          await log(j.id, "Canceled");
        }
        return map.job(await one(`select ${map.JOB_COLS} from ${map.JOB_FROM} where j.id = $1`, [j.id], "Job"));
      },
      "Editor",
      "change jobs",
    ),
  );
}
