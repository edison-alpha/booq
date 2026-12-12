import type { AnyElysia } from "elysia";
import { z } from "zod";
import { PLATFORMS, SHORT_LENGTHS, STAGES, type ShortDetail, type ShortLength, type Stage } from "@booq/api-types";
import { withAi } from "../lib/ai/choice.ts";
import { rewriteBeat, timed, writeScript } from "../lib/ai/tasks.ts";
import { conflict, invalid } from "../lib/errors.ts";
import { clampLimit, iso, newId, noContent, offsetOf, pageOf, parse } from "../lib/http.ts";
import { enqueue } from "../lib/jobs.ts";
import * as map from "../lib/map.ts";
import { guarded, json, nextDisplay, one, ownShort, q, workspaceOf } from "./kit.ts";

/** Manual moves, from the short state machine. Moving back to Ideas is always allowed. */
const MOVES: Partial<Record<Stage, Stage[]>> = {
  Ideas: ["Scripting"],
  Scripting: ["Producing"],
  Producing: ["Needs revision", "Ready to post"],
  "Needs revision": ["Producing"],
  "Ready to post": ["Scheduled"],
  Scheduled: ["Ready to post"],
};

const Create = z.object({
  title: z.string().trim().min(1, "A title is required."),
  series: z.string().nullish(),
  stage: z.enum(STAGES).optional(),
  platforms: z.array(z.enum(PLATFORMS)).default([]),
  lengthSec: z.number().refine((n): n is ShortLength => (SHORT_LENGTHS as readonly number[]).includes(n), "Pick one of the listed lengths."),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
  generateScript: z.boolean().optional(),
});

const Patch = z.object({
  title: z.string().trim().min(1).optional(),
  series: z.string().nullable().optional(),
  stage: z.enum(STAGES).optional(),
  platforms: z.array(z.enum(PLATFORMS)).optional(),
  lengthSec: Create.shape.lengthSec.optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  notes: z.string().optional(),
  tags: z.array(z.string()).optional(),
  owners: z.array(z.string()).optional(),
  revisionNote: z.string().nullable().optional(),
});

const BeatsIn = z.object({
  beats: z.array(z.object({ kind: z.enum(["Hook", "Beat", "CTA"]), text: z.string().trim().min(1, "A beat cannot be empty.") })).min(1),
});

export async function latestScript(shortId: string) {
  const [r] = await q<{ version: number; beats: { kind: "Hook" | "Beat" | "CTA"; at: string; text: string }[] }>(
    "select version, beats from scripts where short_id = $1 order by version desc limit 1",
    [shortId],
  );
  return r;
}

export async function saveScript(shortId: string, beats: { kind: "Hook" | "Beat" | "CTA"; text: string }[], author: string) {
  const withTimes = timed(beats);
  const prev = await latestScript(shortId);
  const version = (prev?.version ?? 0) + 1;
  await q("insert into scripts (id, short_id, version, beats, author) values ($1,$2,$3,$4::jsonb,$5)", [newId(), shortId, version, json(withTimes), author]);
  await q("update shorts set updated_at = now(), stage = case when stage = 'Ideas' then 'Scripting' else stage end where id = $1", [shortId]);
  return { version, beats: withTimes };
}

async function detail(id: string, workspaceId: string): Promise<ShortDetail> {
  const r = await one(`select ${map.SHORT_COLS}, s.created_at from shorts s where s.id = $1 and s.workspace_id = $2 and s.deleted_at is null`, [id, workspaceId], "Short");
  const base = map.short(r);
  const [jobRow] = base.currentJobId
    ? await q(`select ${map.JOB_COLS} from ${map.JOB_FROM} where j.id = $1`, [base.currentJobId])
    : [];
  const posts = await q("select id, short_id, platform, title, scheduled_at, status, note from posts where short_id = $1 order by scheduled_at", [id]);
  const logs = base.currentJobId
    ? await q("select at, text from job_logs where job_id = $1 order by id desc limit 5", [base.currentJobId])
    : [];
  const script = await latestScript(id);
  return {
    ...base,
    job: jobRow ? map.job(jobRow) : null,
    script: script?.beats ?? [],
    posts: posts.map(map.post),
    activity: [
      { at: base.updatedAt, text: `Stage: ${base.stage}` },
      ...logs.map((l) => ({ at: iso(l.at), text: String(l.text) })),
      { at: iso(r.created_at), text: "Short dibuat" },
    ],
  };
}

/** A bare idea card, used by the agent when the user adds one of its suggestions. */
export async function createIdea(workspaceId: string, userId: string, idea: { title: string; series: string | null; notes?: string; assetIds?: string[] }) {
  const id = newId();
  const display = await nextDisplay(workspaceId, "short");
  await q(
    `insert into shorts (id, workspace_id, display_id, title, series, stage, platforms, length_sec, tag, notes, created_by)
     values ($1,$2,$3,$4,$5,'Ideas','["TikTok"]'::jsonb,45,'Agent idea',$7,$6)`,
    [id, workspaceId, display, idea.title, idea.series, userId, idea.notes?.trim() || "Idea from the agent."],
  );
  for (const [i, assetId] of (idea.assetIds ?? []).entries()) {
    const [asset] = await q("select id from assets where id = $1 and workspace_id = $2", [assetId, workspaceId]);
    if (!asset) continue;
    await q("insert into asset_usages (asset_id, short_id, role) values ($1,$2,'reference') on conflict do nothing", [assetId, id]);
    await q("insert into short_references (id, short_id, kind, title, url, asset_id, note) values ($1,$2,'asset',$3,null,$4,'Attached in the Agent chat.')", [newId(), id, `Reference picture ${i + 1}`, assetId]);
  }
  return id;
}

export function shortsRoutes(app: AnyElysia) {
  app.get(
    "/shorts",
    guarded(async ({ query }, a) => {
      const term = query.q?.trim().toLowerCase();
      const limit = clampLimit(query.limit);
      const rows = await q(
        `select ${map.SHORT_COLS} from shorts s
          where s.workspace_id = $1 and s.deleted_at is null
            and ($2::text is null or lower(s.title) like '%' || $2 || '%')
            and ($3::text is null or s.stage = $3)
          order by s.updated_at desc limit $4 offset $5`,
        [a.workspaceId, term ?? null, query.stage ?? null, limit + 1, offsetOf(query)],
      );
      return pageOf(rows.map(map.short), query);
    }),
  );

  app.get("/shorts/:id", guarded(({ params }, a) => detail(params.id, a.workspaceId)));

  app.post(
    "/shorts",
    guarded(async ({ body }, a) => {
      const v = parse(Create, body);
      const id = newId();
      const display = await nextDisplay(a.workspaceId, "short");
      await q(
        `insert into shorts (id, workspace_id, display_id, title, series, stage, platforms, length_sec, due_date, created_by)
         values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10)`,
        [id, a.workspaceId, display, v.title, v.series ?? null, v.stage ?? "Ideas", json(v.platforms), v.lengthSec, v.dueDate ?? null, a.user.id],
      );
      if (v.generateScript) await enqueue({ workspaceId: a.workspaceId, type: "script_generate", shortId: id, requestedBy: "user", owner: a.user.name });
      const r = await one(`select ${map.SHORT_COLS} from shorts s where s.id = $1`, [id], "Short");
      return map.short(r);
    }, "Editor", "create shorts"),
  );

  /** Removes a short from the pipeline. Its files stay in Assets. A short with a job still running cannot be removed. */
  app.delete(
    "/shorts/:id",
    guarded(
      async ({ params }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        const [busy] = await q("select 1 from jobs where short_id = $1 and status in ('queued','running') limit 1", [s.id]);
        if (busy) throw conflict("short.busy", "A job is still running for this short. Cancel it first, then delete the short.");
        await q("update shorts set deleted_at = now() where id = $1", [s.id]);
        return noContent();
      },
      "Editor",
      "delete shorts",
    ),
  );

  app.patch(
    "/shorts/:id",
    guarded(async ({ params, body }, a) => {
      const v = parse(Patch, body);
      const s = await ownShort(params.id, a.workspaceId);
      if (v.stage && v.stage !== s.stage) {
        const from = s.stage as Stage;
        const ok = v.stage === "Ideas" || MOVES[from]?.includes(v.stage);
        if (!ok) throw conflict("stage.invalid_transition", `A short in "${from}" cannot move straight to "${v.stage}".`);
        if (from === "Producing" && v.stage === "Ready to post") {
          const [j] = await q<{ status: string }>("select j.status from jobs j join shorts s on s.current_job_id = j.id where s.id = $1", [s.id]);
          if (j?.status !== "done") throw conflict("stage.invalid_transition", "The render is not finished, so this short is not ready to post.");
        }
        if (v.stage === "Scheduled") throw conflict("stage.invalid_transition", "Jadwalkan lewat Composer supaya platform dan waktunya jelas.");
      }
      const sets: string[] = [];
      const vals: unknown[] = [params.id];
      const add = (col: string, val: unknown, cast = "") => {
        vals.push(val);
        sets.push(`${col} = $${vals.length}${cast}`);
      };
      if (v.title !== undefined) add("title", v.title);
      if (v.series !== undefined) add("series", v.series);
      if (v.stage !== undefined) add("stage", v.stage);
      if (v.platforms !== undefined) add("platforms", json(v.platforms), "::jsonb");
      if (v.lengthSec !== undefined) add("length_sec", v.lengthSec);
      if (v.dueDate !== undefined) add("due_date", v.dueDate);
      if (v.notes !== undefined) add("notes", v.notes);
      if (v.tags !== undefined) add("tags", json(v.tags), "::jsonb");
      if (v.owners !== undefined) add("owners", json(v.owners), "::jsonb");
      if (v.revisionNote !== undefined) add("revision_note", v.revisionNote);
      if (sets.length) await q(`update shorts set ${sets.join(", ")}, updated_at = now() where id = $1`, vals);
      return map.short(await one(`select ${map.SHORT_COLS} from shorts s where s.id = $1`, [params.id], "Short"));
    }, "Editor", "edit shorts"),
  );

  /* ---------- script ---------- */

  app.get(
    "/shorts/:id/script",
    guarded(async ({ params }, a) => {
      await ownShort(params.id, a.workspaceId);
      const rows = await q("select version, beats, author, created_at from scripts where short_id = $1 order by version desc", [params.id]);
      return { data: rows.map((r) => ({ version: r.version, beats: r.beats, author: r.author, at: iso(r.created_at) })), nextCursor: null };
    }),
  );

  app.put(
    "/shorts/:id/script",
    guarded(async ({ params, body }, a) => {
      await ownShort(params.id, a.workspaceId);
      const v = parse(BeatsIn, body);
      if (v.beats[0]!.kind !== "Hook") throw invalid("The first beat must be a Hook.");
      return saveScript(params.id, v.beats, a.user.name);
    }, "Editor", "edit scripts"),
  );

  app.post(
    "/shorts/:id/script/generate",
    guarded(async ({ params, body }, a) => {
      const s = await ownShort(params.id, a.workspaceId);
      const v = parse(z.object({ topic: z.string().optional(), tone: z.string().optional(), notes: z.string().optional(), lengthSec: Create.shape.lengthSec.optional(), ai: z.string().optional() }), body);
      const ws = await workspaceOf(a.workspaceId);
      const lengthSec = v.lengthSec ?? s.length_sec;
      if (lengthSec !== s.length_sec) await q("update shorts set length_sec = $1 where id = $2", [lengthSec, s.id]);
      const refs = await q<{ title: string; note: string }>("select title, note from short_references where short_id = $1", [s.id]);
      const beats = await withAi(v.ai, () => writeScript(
        { workspaceId: a.workspaceId },
        {
          topic: v.topic?.trim() || s.title,
          series: s.series,
          lengthSec,
          tone: v.tone,
          brandVoice: ws.brand_voice,
          language: ws.language,
          platforms: s.platforms as never,
          notes: [s.notes, v.notes].filter(Boolean).join("\n"),
          references: refs.map((r) => (r.note ? `${r.title}: ${r.note}` : r.title)),
        },
      ));
      return saveScript(s.id, beats, "Claude");
    }, "Editor", "write scripts"),
  );

  app.post(
    "/shorts/:id/script/rewrite",
    guarded(async ({ params, body }, a) => {
      await ownShort(params.id, a.workspaceId);
      const v = parse(z.object({ index: z.number().int().min(0), instruction: z.string().trim().min(1, "Describe what should change."), ai: z.string().optional() }), body);
      const cur = await latestScript(params.id);
      if (!cur || v.index >= cur.beats.length) throw invalid("Beat not found.");
      const beats = await withAi(v.ai, () => rewriteBeat({ workspaceId: a.workspaceId }, cur.beats, v.index, v.instruction));
      return saveScript(params.id, beats, "Claude");
    }, "Editor", "rewrite scripts"),
  );
}
