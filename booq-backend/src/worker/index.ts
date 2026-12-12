import type { AudioLanguage, JobStep, JobType, Platform } from "@booq/api-types";
import { db } from "../lib/db/client.ts";
import { AppError } from "../lib/errors.ts";
import { newId } from "../lib/http.ts";
import { log as logLine } from "../lib/jobs.ts";
import { log } from "../lib/log.ts";
import { writeCaption, writeScript } from "../lib/ai/tasks.ts";
import { speak } from "../lib/ai/speech.ts";
import { saveFile, sizeLabel } from "../lib/storage.ts";
import { notify, q } from "../routes/kit.ts";
import { latestScript, saveScript } from "../routes/shorts.ts";
import { renderShots } from "./engines.ts";

type JobRow = { id: string; workspace_id: string; type: JobType; short_id: string | null; steps: JobStep[]; payload: Record<string, unknown>; display_id: string };

class Canceled extends Error {}

const fmt = (ms: number) => `${Math.max(1, Math.round(ms / 1000))}s`;

/** Runs the named step: marks it running, runs it, records its detail and duration, and moves progress forward. */
async function step<T>(job: JobRow, name: string, fn: () => Promise<{ detail?: string; value?: T }>): Promise<T | undefined> {
  const idx = job.steps.findIndex((s) => s.name === name);
  const total = job.steps.length;
  const set = async (patch: Partial<JobStep>, progress: number, current: string) => {
    if (idx >= 0) job.steps[idx] = { ...job.steps[idx]!, ...patch };
    await q("update jobs set steps = $2::jsonb, progress = $3, current_step = $4, updated_at = now() where id = $1 and status = 'running'", [job.id, JSON.stringify(job.steps), progress, current]);
  };
  const [cur] = await q<{ status: string }>("select status from jobs where id = $1", [job.id]);
  if (cur?.status !== "running") throw new Canceled();
  const started = Date.now();
  await set({ status: "running" }, idx / total, name);
  try {
    const r = await fn();
    await set({ status: "done", detail: r.detail ?? "", duration: fmt(Date.now() - started) }, (idx + 1) / total, name);
    if (r.detail) await logLine(job.id, `${name}: ${r.detail}`);
    return r.value;
  } catch (e) {
    if (idx >= 0) job.steps[idx] = { ...job.steps[idx]!, status: "failed", detail: (e as Error).message, duration: fmt(Date.now() - started) };
    throw e;
  }
}

async function audioPlanOf(shortId: string) {
  const [p] = await q<{ data: { voiceId: string | null; language: AudioLanguage } }>("select data from audio_plans where short_id = $1", [shortId]);
  if (!p?.data.voiceId) throw new AppError(409, "audio.no_voice", "Pick a voice in the Audio step before rendering.");
  return p.data;
}

async function voiceOver(job: JobRow): Promise<{ detail: string; value: string }> {
  const shortId = job.short_id!;
  const plan = await audioPlanOf(shortId);
  const script = await latestScript(shortId);
  if (!script?.beats.length) throw new AppError(409, "script.missing", "This short has no script to read.");
  const text = script.beats.map((b) => b.text).join(" ");
  const out = await speak({ workspaceId: job.workspace_id, jobId: job.id, purpose: "voice" }, plan.voiceId!, plan.language, text);
  const file = await saveFile(out.bytes, out.ext);
  const [s] = await q<{ title: string }>("select title from shorts where id = $1", [shortId]);
  const assetId = newId();
  await q(
    "insert into assets (id, workspace_id, name, kind, size_label, meta, duration, folder, storage_key, mime, size_bytes) values ($1,$2,$3,'Audio',$4,'Voice-over',$5,'Voice-over',$6,'audio/mpeg',$7)",
    [assetId, job.workspace_id, `${s?.title ?? "Voice-over"} voice-over.${out.ext}`, sizeLabel(file.size), out.durationSec ? `${Math.floor(out.durationSec / 60)}:${String(Math.round(out.durationSec % 60)).padStart(2, "0")}` : null, file.key, file.size],
  );
  await q("insert into asset_usages (asset_id, short_id, role) values ($1,$2,'voice-over') on conflict do nothing", [assetId, shortId]);
  return { detail: `${text.split(/\s+/).length} words read`, value: assetId };
}

async function run(job: JobRow) {
  const shortId = job.short_id;
  switch (job.type) {
    case "script_generate": {
      await step(job, "Script", async () => {
        const [s] = await q<{ title: string; series: string | null; length_sec: number; platforms: Platform[]; notes: string }>("select title, series, length_sec, platforms, notes from shorts where id = $1", [shortId]);
        const [ws] = await q<{ brand_voice: string; language: string }>("select brand_voice, language from workspaces where id = $1", [job.workspace_id]);
        const beats = await writeScript({ workspaceId: job.workspace_id, jobId: job.id }, { topic: s!.title, series: s!.series, lengthSec: s!.length_sec, platforms: s!.platforms, notes: s!.notes, brandVoice: ws?.brand_voice, language: ws?.language });
        await saveScript(shortId!, beats, "Claude");
        await q("update shorts set stage = case when stage = 'Ideas' then 'Scripting' else stage end, updated_at = now() where id = $1", [shortId]);
        return { detail: `${beats.length} beats written` };
      });
      return;
    }
    case "voice_over": {
      await step(job, "Voice-over", () => voiceOver(job));
      return;
    }
    case "captions": {
      await step(job, "Caption", async () => {
        const [s] = await q<{ title: string; series: string | null; platforms: Platform[] }>("select title, series, platforms from shorts where id = $1", [shortId]);
        const [ws] = await q<{ brand_voice: string; language: string }>("select brand_voice, language from workspaces where id = $1", [job.workspace_id]);
        for (const platform of s!.platforms) {
          const caption = await writeCaption({ workspaceId: job.workspace_id, jobId: job.id }, { title: s!.title, platform, series: s!.series, brandVoice: ws?.brand_voice, language: ws?.language });
          await logLine(job.id, `${platform} caption: ${caption.replace(/\s+/g, " ").slice(0, 160)}`);
        }
        return { detail: `${s!.platforms.length} captions written` };
      });
      return;
    }
    case "create_video":
    case "re_render": {
      await step(job, "Script", async () => {
        const script = await latestScript(shortId!);
        if (!script?.beats.length) throw new AppError(409, "script.missing", "This short has no script yet.");
        return { detail: `Script v${script.version}, ${script.beats.length} beats` };
      });
      await step(job, "Voice-over", () => voiceOver(job));
      await step(job, "Scenes and shots", async () => {
        const [b] = await q<{ status: string; panels: unknown[] }>("select status, panels from storyboards where short_id = $1", [shortId]);
        if (b?.status !== "approved") throw new AppError(409, "storyboard.not_approved", "The storyboard is no longer approved.");
        const [p] = await q<{ engine: string }>("select engine from produce_plans where short_id = $1", [shortId]);
        await renderShots({ jobId: job.id, shortId: shortId!, workspaceId: job.workspace_id, engine: p?.engine ?? "kling", panels: b.panels });
        return { detail: `${b.panels.length} shots` };
      });
      // Render, caption and publish only run once real shots exist, so the job stops above until an engine is connected.
      return;
    }
    default:
      throw new AppError(501, "job.unsupported", `Jobs of type "${job.type}" are not available yet.`);
  }
}

async function finish(job: JobRow, e: unknown) {
  if (e instanceof Canceled) return;
  const err = e instanceof AppError ? e : new AppError(500, "internal", (e as Error)?.message ?? "Unknown error");
  const waiting = err.code === "provider.not_configured" || err.code === "render.engine_not_configured";
  await q(
    "update jobs set status = $2, error_code = $3, error_detail = $4, steps = $5::jsonb, current_step = $6, updated_at = now() where id = $1 and status = 'running'",
    [job.id, waiting ? "waiting_provider" : "failed", err.code, err.message, JSON.stringify(job.steps), waiting ? "Waiting for a provider" : "Failed"],
  );
  await logLine(job.id, `Stopped: ${err.message}`);
  await notify(job.workspace_id, { title: `${job.display_id} ${waiting ? "is waiting for setup" : "failed"}`, detail: err.message, kind: "Jobs", href: `/jobs/${job.id}` });
}

async function complete(job: JobRow) {
  const [done] = await q("update jobs set status = 'done', progress = 1, current_step = 'Done', updated_at = now() where id = $1 and status = 'running' returning id", [job.id]);
  if (!done) return;
  await logLine(job.id, "Finished");
  if (job.short_id && (job.type === "create_video" || job.type === "re_render"))
    await q("update shorts set stage = 'Ready to post', updated_at = now() where id = $1 and stage = 'Producing'", [job.short_id]);
  await notify(job.workspace_id, { title: `${job.display_id} finished`, kind: "Jobs", href: `/jobs/${job.id}` });
}

/** Takes the oldest queued job. `skip locked` lets several API processes share one database safely. */
async function claim(): Promise<JobRow | undefined> {
  const [row] = await (await db()).query<JobRow>(
    `update jobs set status = 'running', attempts = attempts + 1, updated_at = now()
      where id = (select id from jobs where status = 'queued' and run_after <= now() order by created_at limit 1 for update skip locked)
      returning id, workspace_id, type, short_id, steps, payload, display_id`,
  );
  return row;
}

/** Posts that came due. No platform connector exists yet, so they fail with a plain reason instead of pretending to publish. */
async function duePosts() {
  const rows = await q<{ id: string; workspace_id: string; platform: string; title: string }>(
    "update posts set status = 'failed', attempts = attempts + 1, note = 'No publisher is set up for ' || platform || ' yet' where status = 'scheduled' and scheduled_at <= now() returning id, workspace_id, platform, title",
  );
  for (const p of rows) await notify(p.workspace_id, { title: `Could not post to ${p.platform}`, detail: `${p.title}: no publisher is set up for ${p.platform} yet`, kind: "Accounts", href: "/calendar" });
}

let timer: ReturnType<typeof setInterval> | undefined;
let busy = false;

export async function tick() {
  if (busy) return;
  busy = true;
  try {
    await duePosts();
    for (let job = await claim(); job; job = await claim()) {
      try {
        await run(job);
        await complete(job);
      } catch (e) {
        await finish(job, e);
      }
    }
  } catch (e) {
    log("worker.tick_failed", { error: (e as Error).message }, "error");
  } finally {
    busy = false;
  }
}

export function startWorker(everyMs = 2000) {
  // A job left "running" by a crashed process goes back to the queue.
  void q("update jobs set status = 'queued' where status = 'running'").then(() => {
    timer = setInterval(() => void tick(), everyMs);
    log("worker.started", { everyMs });
  });
}

export const stopWorker = () => timer && clearInterval(timer);
