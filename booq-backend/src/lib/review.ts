import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import type { VideoReview } from "@booq/api-types";
import { assertBudget, recordCall } from "./ai/budget.ts";
import { claude, type Block } from "./ai/claude.ts";
import { currentChoice } from "./ai/choice.ts";
import { env } from "./env.ts";
import { AppError } from "./errors.ts";
import { oneShotFull, workspaceSkills, workspaceStyle } from "./hermes.ts";
import { path } from "../worker/assemble.ts";

const AREAS = ["hook", "pacing", "visual", "audio", "text", "cta", "format", "brand"] as const;

const Out = z.object({
  score: z.number().min(0).max(100),
  summary: z.string().min(1),
  strengths: z.array(z.string()).max(6).default([]),
  issues: z
    .array(
      z.object({
        atSec: z.number().min(0).nullable().default(null),
        area: z.enum(AREAS),
        severity: z.enum(["high", "medium", "low"]),
        problem: z.string().min(1),
        fix: z.string().min(1),
      }),
    )
    .max(14),
  revisionBrief: z.string().min(1),
});

type Facts = { seconds: number; width: number; height: number; hasAudio: boolean; meanVolumeDb: number | null };

async function sh(cmd: string[], timeoutMs = 60_000): Promise<{ out: string; err: string; code: number }> {
  const p = Bun.spawn(cmd, { stdout: "pipe", stderr: "pipe" });
  const timer = setTimeout(() => p.kill(), timeoutMs);
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  clearTimeout(timer);
  return { out, err, code };
}

/** Length, size and sound of the file, read with ffprobe and ffmpeg. Fails clearly when the tools are missing. */
export async function facts(file: string): Promise<Facts> {
  let probe;
  try {
    probe = await sh(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height", "-of", "json", file]);
  } catch {
    throw new AppError(503, "render.ffmpeg_missing", "ffmpeg is not installed on the server, so the video cannot be inspected.");
  }
  const j = JSON.parse(probe.out || "{}") as { format?: { duration?: string }; streams?: { codec_type: string; width?: number; height?: number }[] };
  const video = j.streams?.find((s) => s.codec_type === "video");
  if (!video) throw new AppError(400, "input.invalid", "That file has no video stream.");
  const hasAudio = Boolean(j.streams?.some((s) => s.codec_type === "audio"));
  let meanVolumeDb: number | null = null;
  if (hasAudio) {
    const v = await sh(["ffmpeg", "-hide_banner", "-i", file, "-af", "volumedetect", "-vn", "-f", "null", "-"], 120_000);
    const m = v.err.match(/mean_volume:\s*(-?[\d.]+) dB/);
    meanVolumeDb = m ? Number(m[1]) : null;
  }
  return { seconds: Number(j.format?.duration) || 0, width: video.width ?? 0, height: video.height ?? 0, hasAudio, meanVolumeDb };
}

/** Problems that can be measured, so they are never left to the model's eye. */
export function measured(f: Facts, targetSec: number | null): VideoReview["issues"] {
  const out: VideoReview["issues"] = [];
  if (f.width && f.height && Math.abs(f.width / f.height - 9 / 16) > 0.03)
    out.push({ atSec: null, area: "format", severity: "high", problem: `The video is ${f.width}x${f.height}, not vertical 9:16, so TikTok, Reels and Shorts will crop or letterbox it.`, fix: "Render again at 1080x1920." });
  if (!f.hasAudio) out.push({ atSec: null, area: "audio", severity: "high", problem: "The file has no audio track.", fix: "Add a voice-over or music track." });
  else if (f.meanVolumeDb !== null && f.meanVolumeDb < -30)
    out.push({ atSec: null, area: "audio", severity: "medium", problem: `Audio is very quiet (mean ${f.meanVolumeDb.toFixed(0)} dB).`, fix: "Normalise the loudness to about -16 LUFS." });
  if (targetSec && f.seconds && f.seconds > targetSec * 1.25)
    out.push({ atSec: null, area: "pacing", severity: "medium", problem: `The video runs ${Math.round(f.seconds)}s but the short is planned for ${targetSec}s.`, fix: `Cut it down toward ${targetSec}s.` });
  return out;
}

/** Eight still frames spread over the video, as jpeg files in a temp folder. */
export async function frames(file: string, seconds: number, dir: string): Promise<{ at: number; file: string }[]> {
  const n = 8;
  const out: { at: number; file: string }[] = [];
  for (let i = 0; i < n; i++) {
    const at = Math.min(Math.max(seconds - 0.2, 0), i === 0 ? 0.2 : (seconds * i) / (n - 1) - (i === n - 1 ? 0.2 : 0));
    const f = join(dir, `f${i}.jpg`);
    const r = await sh(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-ss", at.toFixed(2), "-i", file, "-frames:v", "1", "-vf", "scale=360:-2", "-q:v", "5", f]);
    if (r.code === 0) out.push({ at: Math.round(at * 10) / 10, file: f });
  }
  if (out.length < 3) throw new AppError(400, "input.invalid", "Frames could not be read from that video.");
  return out;
}

const SYSTEM =
  "You are a strict short-form video editor reviewing a finished vertical video for TikTok, Reels and YouTube Shorts. " +
  "You are given still frames taken at known times plus measured facts. Find what is weak and say exactly how to fix it, in terms another AI can act on when it re-makes the video. " +
  "Judge the hook in the first 3 seconds, pacing, whether visuals change often enough, readability of on-screen text, consistency of characters and style, audio, the call to action, and fit with the workspace documents and style below. " +
  "You see only stills, so never claim to have heard the audio or seen motion; say so when something cannot be judged. Do not invent problems: an empty issues list is fine for a good video.";

/** Reviews the final video of a short and returns what to fix. Budget and workspace style apply like any AI task. */
export async function reviewVideo(c: { workspaceId: string }, storageKey: string, ctx: { title: string; targetSec: number | null; notes: string }): Promise<VideoReview> {
  const file = path(storageKey);
  const f = await facts(file);
  const found = measured(f, ctx.targetSec);
  const dir = await mkdtemp(join(tmpdir(), "booq-review-"));
  try {
    const shots = await frames(file, f.seconds, dir);
    const prompt = [
      `Title: ${ctx.title}`,
      ctx.notes ? `Caption and notes: ${ctx.notes}` : "",
      `Measured: ${f.seconds.toFixed(1)}s, ${f.width}x${f.height}, ${f.hasAudio ? `audio mean ${f.meanVolumeDb?.toFixed(0) ?? "?"} dB` : "no audio"}.`,
      `Frames, in order, at seconds: ${shots.map((s) => s.at).join(", ")}.`,
      found.length ? `Already measured, do not repeat: ${found.map((i) => i.problem).join(" ")}` : "",
      `Return {"score":0-100,"summary":"2 sentences","strengths":["..."],"issues":[{"atSec":number or null,"area":"${AREAS.join("|")}","severity":"high|medium|low","problem":"what is wrong","fix":"what to change, specific"}],"revisionBrief":"one paragraph the video-making AI can follow to make version 2"}. Most important issues first, at most 10.`,
    ]
      .filter(Boolean)
      .join("\n");

    const choice = currentChoice();
    let text: string;
    if (choice?.kind === "hermes") {
      await assertBudget(c.workspaceId);
      const style = await workspaceStyle(c.workspaceId, false);
      const r = await oneShotFull(
        choice.provider,
        choice.model,
        `${SYSTEM}${style}\n\n${prompt}\n\nThe frames are image files, in order: ${shots.map((s) => s.file).join(", ")}. Look at all of them with the vision tool. Answer with one JSON value and nothing else.`,
        { tools: "vision", skills: await workspaceSkills(c.workspaceId), timeoutMs: 240_000 },
      );
      text = r.text;
      await recordCall(c.workspaceId, "video.review", { provider: "hermes", model: `${choice.provider}${choice.model ? `/${choice.model}` : ""}`, tokensIn: r.tokensIn, tokensOut: r.tokensOut, costUsd: r.costUsd });
    } else {
      if (!env().anthropicKey) throw new AppError(503, "provider.not_configured", "Reviewing a video needs a vision model. Save a Claude key under Integrations, or pick a signed-in Hermes model.");
      const content: Block[] = [];
      for (const s of shots) {
        content.push({ type: "text", text: `Frame at ${s.at}s:` });
        content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: Buffer.from(await readFile(s.file)).toString("base64") } });
      }
      content.push({ type: "text", text: `${prompt}\nAnswer with one JSON value and nothing else.` });
      text = (await claude({ workspaceId: c.workspaceId, purpose: "video.review" }, { system: SYSTEM, messages: [{ role: "user", content }], maxTokens: 3000 })).text;
    }
    const start = text.search(/\{/);
    const end = text.lastIndexOf("}");
    let parsed: z.infer<typeof Out>;
    try {
      parsed = Out.parse(JSON.parse(text.slice(start, end + 1)));
    } catch {
      throw new AppError(502, "ai.bad_output", "The model replied in a format that could not be used. Try again.");
    }
    const rank = { high: 0, medium: 1, low: 2 } as const;
    const issues = [...found, ...parsed.issues].sort((a, b) => rank[a.severity] - rank[b.severity]);
    const high = issues.filter((i) => i.severity === "high").length;
    const brief = found.length ? `${parsed.revisionBrief}\nAlso fix: ${found.map((i) => i.fix).join(" ")}` : parsed.revisionBrief;
    return {
      score: Math.round(parsed.score),
      verdict: high > 0 || parsed.score < 70 ? "revise" : "ready",
      summary: parsed.summary,
      strengths: parsed.strengths,
      issues,
      revisionBrief: brief,
      measured: { seconds: Math.round(f.seconds * 10) / 10, width: f.width, height: f.height, hasAudio: f.hasAudio },
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
