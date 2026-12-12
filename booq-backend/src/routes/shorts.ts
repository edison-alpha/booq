import type { AnyElysia } from "elysia";
import { z } from "zod";
import { PLATFORMS, SHORT_LENGTHS, STAGES, type ShortDetail, type ShortLength, type Stage } from "@booq/api-types";
import { withAi } from "../lib/ai/choice.ts";
import { rewriteBeat, timed, writeScript } from "../lib/ai/tasks.ts";
import { SignJWT, jwtVerify } from "jose";
import { secret } from "../lib/auth.ts";
import { env } from "../lib/env.ts";
import { AppError, conflict, invalid } from "../lib/errors.ts";
import { clampLimit, iso, newId, noContent, offsetOf, pageOf, parse } from "../lib/http.ts";
import { enqueue } from "../lib/jobs.ts";
import { mimeOf, saveFile, sizeLabel } from "../lib/storage.ts";
import { probeSeconds } from "../worker/assemble.ts";
import { reviewVideo } from "../lib/review.ts";
import { attachFile } from "./projects.ts";
import * as map from "../lib/map.ts";
import { guarded, json, nextDisplay, one, ownShort, q, workspaceOf } from "./kit.ts";

/** A finished video becomes a short that is ready to post, or a new version of an existing short (field shortId). */
export async function importVideo(a: { workspaceId: string; user: { id: string } }, f: Record<string, unknown>) {
  const file = f.file;
  if (!(file instanceof File)) throw invalid("Send the video as a multipart field named file.");
  const ext = (file.name.split(".").pop() ?? "").toLowerCase();
  if (!["mp4", "mov", "webm"].includes(ext)) throw invalid("Upload an .mp4, .mov or .webm video.");
  if (file.size > 200 * 1024 * 1024) throw invalid("Videos can be up to 200 MB.");
  const text = (k: string) => (typeof f[k] === "string" ? (f[k] as string).trim() : "");
  const title = text("title") || file.name.replace(/\.[^.]+$/, "");
  const platforms = text("platforms")
    .split(",")
    .map((x) => x.trim())
    .filter((x): x is (typeof PLATFORMS)[number] => (PLATFORMS as readonly string[]).includes(x));
  const saved = await saveFile(await file.arrayBuffer(), ext);
  const seconds = Math.round((await probeSeconds(saved.key)) ?? (Number(text("lengthSec")) || 0));
  const lengthSec = SHORT_LENGTHS.find((n) => n >= seconds) ?? SHORT_LENGTHS[SHORT_LENGTHS.length - 1]!;
  const assetId = newId();
  const existing = text("shortId") ? await ownShort(text("shortId"), a.workspaceId) : null;
  const shortId = existing?.id ?? newId();
  const display = await nextDisplay(a.workspaceId, "short");
  await q(
    "insert into assets (id, workspace_id, name, kind, size_label, meta, duration, folder, storage_key, mime, size_bytes, created_by) values ($1,$2,$3,'Video',$4,'Uploaded from an agent',$5,'Uploads',$6,$7,$8,$9)",
    [assetId, a.workspaceId, `${title}.${ext}`, sizeLabel(saved.size), seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : null, saved.key, mimeOf(ext), saved.size, a.user.id],
  );
  if (existing) {
    // A new version of a video booq already knows: it replaces the final file and goes back to ready.
    await q("delete from asset_usages where short_id = $1 and role = 'final'", [shortId]);
    await q("update shorts set stage = case when stage in ('Needs revision','Producing') then 'Ready to post' else stage end, revision_note = null, updated_at = now() where id = $1", [shortId]);
  } else {
    await q(
      `insert into shorts (id, workspace_id, display_id, title, series, stage, platforms, length_sec, notes, created_by)
       values ($1,$2,$3,$4,$5,'Ready to post',$6::jsonb,$7,$8,$9)`,
      [shortId, a.workspaceId, display, title, text("series") || null, json(platforms), lengthSec, text("caption"), a.user.id],
    );
  }
  await q("insert into asset_usages (asset_id, short_id, role) values ($1,$2,'final')", [assetId, shortId]);
  const r = await one(`select ${map.SHORT_COLS} from shorts s where s.id = $1`, [shortId], "Short");
  return { ...map.short(r), assetId, durationSec: seconds || null };
}

const usedTickets = new Set<string>();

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

  /**
   * A finished video made outside booq (for example by Claude through the MCP server). It becomes a short that is
   * ready to post, with the file as its final video, so scheduling and publishing are managed here.
   */
  app.post(
    "/shorts/import",
    guarded(({ body }, a) => importVideo(a, (body ?? {}) as Record<string, unknown>), "Editor", "upload videos"),
  );

  /**
   * A one-time upload address for a finished video, so an agent can send the file straight to booq with curl
   * instead of hosting it somewhere first. The address works for 30 minutes and for one upload.
   */
  app.post(
    "/uploads/ticket",
    guarded(
      async ({ body }, a) => {
        const v = parse(
          z.object({ title: z.string().trim().max(200).optional(), caption: z.string().max(5000).optional(), platforms: z.string().max(200).optional(), series: z.string().max(120).optional(), shortId: z.string().max(80).optional(), taskId: z.string().max(80).optional() }),
          body ?? {},
        );
        if (v.shortId) await ownShort(v.shortId, a.workspaceId);
        if (v.taskId) await one("select id from tasks where id = $1 and workspace_id = $2", [v.taskId, a.workspaceId], "Task");
        const jti = newId();
        const token = await new SignJWT({ ws: a.workspaceId, u: a.user.id, meta: v, kind: "upload" }).setProtectedHeader({ alg: "HS256" }).setJti(jti).setExpirationTime("30m").sign(secret());
        const url = `${env().apiOrigin}/api/uploads/${token}`;
        return { url, expiresInMinutes: 30, curl: `curl -sS -X POST -F "file=@/path/to/video.mp4" "${url}"` };
      },
      "Editor",
      "upload videos",
    ),
  );

  /** Takes the file for a ticket. The ticket is the credential, so no cookie or key is needed. */
  app.post("/uploads/:token", async ({ params, request }: any) => {
    let claims: { ws?: string; u?: string; jti?: string; kind?: string; meta?: Record<string, string> };
    try {
      claims = (await jwtVerify(params.token, secret())).payload as typeof claims;
    } catch {
      throw new AppError(401, "upload.bad_ticket", "This upload address has expired or is not valid. Ask for a new one.");
    }
    if (claims.kind !== "upload" || !claims.ws || !claims.u || !claims.jti) throw new AppError(401, "upload.bad_ticket", "This upload address is not valid.");
    if (usedTickets.has(claims.jti)) throw conflict("upload.used", "This upload address was already used. Ask for a new one.");
    let form: Awaited<ReturnType<Request["formData"]>>;
    try {
      form = await (request as Request).formData();
    } catch {
      throw invalid("Send the video as multipart form data with a field named file.");
    }
    const file = form.get("file");
    if (claims.meta?.taskId) {
      if (!(file instanceof File)) throw invalid("Send the file as a multipart field named file.");
      const data = await attachFile(claims.ws, claims.u, claims.meta.taskId, file);
      usedTickets.add(claims.jti);
      return { data };
    }
    const fields: Record<string, unknown> = { ...(claims.meta ?? {}), file };
    const out = await importVideo({ workspaceId: claims.ws, user: { id: claims.u } }, fields);
    usedTickets.add(claims.jti);
    return out;
  });

  /** The AI review of the short's final video: what is weak and how to fix it. Newest first via GET. */
  app.post(
    "/shorts/:id/review",
    guarded(
      async ({ params, body }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        const v = parse(z.object({ ai: z.string().optional() }), body ?? {});
        const [final] = await q<{ id: string; storage_key: string | null }>(
          "select a.id, a.storage_key from asset_usages u join assets a on a.id = u.asset_id where u.short_id = $1 and u.role = 'final' order by a.created_at desc limit 1",
          [s.id],
        );
        if (!final?.storage_key) throw invalid("This short has no final video yet. Render it or upload one first.");
        const review = await withAi(v.ai, () => reviewVideo({ workspaceId: a.workspaceId }, final.storage_key!, { title: s.title, targetSec: s.length_sec, notes: s.notes }));
        const id = newId();
        await q("insert into video_reviews (id, workspace_id, short_id, asset_id, result) values ($1,$2,$3,$4,$5::jsonb)", [id, a.workspaceId, s.id, final.id, json(review)]);
        if (review.verdict === "revise" && ["Ready to post", "Producing"].includes(s.stage))
          await q("update shorts set stage = 'Needs revision', revision_note = $2, updated_at = now() where id = $1", [s.id, review.revisionBrief.slice(0, 2000)]);
        return { ...review, id, at: new Date().toISOString() };
      },
      "Editor",
      "review videos",
    ),
  );

  app.get(
    "/shorts/:id/review",
    guarded(async ({ params }, a) => {
      await ownShort(params.id, a.workspaceId);
      const [r] = await q<{ id: string; result: unknown; created_at: string | Date }>("select id, result, created_at from video_reviews where short_id = $1 order by created_at desc limit 1", [params.id]);
      return { data: r ? { ...(r.result as object), id: r.id, at: iso(r.created_at) } : null };
    }),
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
