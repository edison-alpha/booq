import type { AudioLanguage, JobStep, JobType, Platform, StoryboardPanel } from "@booq/api-types";
import { db } from "../lib/db/client.ts";
import { AppError } from "../lib/errors.ts";
import { newId } from "../lib/http.ts";
import { log as logLine } from "../lib/jobs.ts";
import { log } from "../lib/log.ts";
import { writeCaption, writeScript } from "../lib/ai/tasks.ts";
import { ensureVoiceover } from "../lib/voiceover.ts";
import { notify, q } from "../routes/kit.ts";
import { latestScript, saveScript } from "../routes/shorts.ts";
import { renderShots, type Shot } from "./engines.ts";
import { assembleVideo, probeSeconds } from "./assemble.ts";
import { publishPost, type DuePost } from "../lib/publish.ts";
import { syncCalendar } from "../lib/google.ts";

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
  return p?.data.voiceId ? p.data : null;
}

async function voiceOver(job: JobRow): Promise<{ detail: string; value?: string }> {
  const r = await ensureVoiceover({ workspaceId: job.workspace_id, jobId: job.id, shortId: job.short_id! });
  if (!r.assetId) return { detail: "No voice chosen, the video has no narration" };
  return { detail: r.reused ? "Using the voice-over you already made, nothing was generated again" : `${r.words} words read`, value: r.assetId };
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
      const voiceId = await step(job, "Voice-over", () => voiceOver(job));
      let shots: Shot[] = [];
      let timeline: { text: string; ms: number }[] = [];
      await step(job, "Scenes and shots", async () => {
        const [b] = await q<{ status: string; panels: StoryboardPanel[] }>("select status, panels from storyboards where short_id = $1", [shortId]);
        if (b?.status !== "approved") throw new AppError(409, "storyboard.not_approved", "The storyboard is no longer approved.");
        // The pictures follow the narration. Each panel lasts as long as its own lines take to read, so the video is never shorter than the voice.
        let panels = b.panels;
        if (voiceId) {
          const [va] = await q<{ storage_key: string | null }>("select storage_key from assets where id = $1", [voiceId]);
          const voiceSec = va?.storage_key ? await probeSeconds(va.storage_key) : null;
          const words = panels.map((x) => Math.max(1, x.narration.split(/\s+/).filter(Boolean).length));
          const sum = words.reduce((n, w) => n + w, 0);
          if (voiceSec) panels = panels.map((x, i) => ({ ...x, durationMs: Math.max(1500, Math.round(((voiceSec + 0.5) * words[i]! / sum) * 1000)) }));
        }
        timeline = panels.map((x) => ({ text: x.narration, ms: x.durationMs }));
        const keyframes: Record<string, string> = {};
        for (const x of panels) {
          if (!x.keyframeAssetId) continue;
          const [k] = await q<{ storage_key: string | null }>("select storage_key from assets where id = $1", [x.keyframeAssetId]);
          if (k?.storage_key) keyframes[x.id] = k.storage_key;
        }
        const [p] = await q<{ engine: string; image_model: string }>("select engine, image_model from produce_plans where short_id = $1", [shortId]);
        shots = await renderShots({ jobId: job.id, shortId: shortId!, workspaceId: job.workspace_id, engine: p?.engine ?? "slides", imageModel: p?.image_model ?? "", keyframes, panels }, async (n, t) => {
          await logLine(job.id, `Shot ${n} of ${t} rendered`);
        });
        return { detail: `${shots.length} shots rendered` };
      });
      await step(job, "Render", async () => {
        const [v] = voiceId ? await q<{ storage_key: string | null }>("select storage_key from assets where id = $1", [voiceId]) : [];
        const [pl] = await q<{ data: { sfx?: { assetId: string | null; status: string; atMs: number }[] } }>("select data from audio_plans where short_id = $1", [shortId]);
        const effects: { key: string; atMs: number }[] = [];
        for (const c of pl?.data.sfx ?? []) {
          if (c.status !== "ready" || !c.assetId) continue;
          const [f] = await q<{ storage_key: string | null }>("select storage_key from assets where id = $1", [c.assetId]);
          if (f?.storage_key) effects.push({ key: f.storage_key, atMs: c.atMs });
        }
        const out = await assembleVideo(shots, v?.storage_key ?? null, effects, timeline);
        const [s] = await q<{ title: string }>("select title from shorts where id = $1", [shortId]);
        const assetId = newId();
        await q(
          "insert into assets (id, workspace_id, name, kind, size_label, meta, duration, folder, storage_key, mime, size_bytes) values ($1,$2,$3,'Video',$4,'Rendered',$5,'Renders',$6,'video/mp4',$7)",
          [assetId, job.workspace_id, `${s?.title ?? "Short"}.mp4`, out.sizeLabel, `0:${String(out.seconds).padStart(2, "0")}`, out.key, out.size],
        );
        await q("delete from asset_usages where short_id = $1 and role = 'final'", [shortId]);
        await q("insert into asset_usages (asset_id, short_id, role) values ($1,$2,'final')", [assetId, shortId]);
        return { detail: `${out.seconds}s, ${out.sizeLabel}` };
      });
      await step(job, "Caption", async () => {
        const [s] = await q<{ title: string; series: string | null; platforms: Platform[] }>("select title, series, platforms from shorts where id = $1", [shortId]);
        const [ws] = await q<{ brand_voice: string; language: string }>("select brand_voice, language from workspaces where id = $1", [job.workspace_id]);
        for (const platform of s!.platforms) {
          const caption = await writeCaption({ workspaceId: job.workspace_id, jobId: job.id }, { title: s!.title, platform, series: s!.series, brandVoice: ws?.brand_voice, language: ws?.language });
          await logLine(job.id, `${platform} caption: ${caption.replace(/\s+/g, " ").slice(0, 160)}`);
        }
        return { detail: `${s!.platforms.length} captions written` };
      });
      await step(job, "Publish", async () => {
        await q("update shorts set stage = 'Ready to post', updated_at = now() where id = $1", [shortId]);
        return { detail: "Ready in the Composer. Nothing is posted until you schedule it." };
      });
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

/** Posts that came due are claimed one at a time, sent through the connected account, and marked published or failed with the real reason. */
async function duePosts() {
  for (;;) {
    const [p] = await q<DuePost>(
      `select id, workspace_id, short_id, account_id, platform, title, caption, youtube_title, label_ai from posts
         where status = 'scheduled' and scheduled_at <= now() order by scheduled_at limit 1`,
    );
    if (!p) return;
    await q("update posts set attempts = attempts + 1 where id = $1", [p.id]);
    try {
      const remote = await publishPost(p);
      await q("update posts set status = 'published', published_at = now(), remote_id = $2, note = '' where id = $1", [p.id, remote]);
      await notify(p.workspace_id, { title: `Posted to ${p.platform}`, detail: p.title, kind: "Accounts", href: "/calendar" });
    } catch (e) {
      const why = e instanceof AppError ? e.message : ((e as Error)?.message ?? "Unknown error");
      await q("update posts set status = 'failed', note = $2 where id = $1", [p.id, why.slice(0, 300)]);
      await notify(p.workspace_id, { title: `Could not post to ${p.platform}`, detail: `${p.title}: ${why}`, kind: "Accounts", href: "/calendar" });
    }
  }
}

let lastCalendar = 0;
async function calendars() {
  if (Date.now() - lastCalendar < 60_000) return;
  lastCalendar = Date.now();
  const ws = await q<{ id: string }>("select id from workspaces");
  for (const w of ws) await syncCalendar(w.id).catch((e) => log("calendar.sync_failed", { error: (e as Error).message }, "warn"));
}

let timer: ReturnType<typeof setInterval> | undefined;
let busy = false;

export async function tick() {
  if (busy) return;
  busy = true;
  try {
    await duePosts();
    await calendars();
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
