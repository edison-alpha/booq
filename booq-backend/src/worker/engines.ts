import type { StoryboardPanel } from "@booq/api-types";
import { env } from "../lib/env.ts";
import { AppError } from "../lib/errors.ts";
import { newId } from "../lib/http.ts";
import { imagePrompt, makeImage } from "../lib/images.ts";
import { saveFile } from "../lib/storage.ts";
import { blenderShots, directorShots, remotionShots } from "./render-engines.ts";
import { ffmpeg, path } from "./assemble.ts";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export type ShotRequest = { jobId: string; shortId: string; workspaceId: string; engine: string; imageModel?: string; keyframes?: Record<string, string>; panels: StoryboardPanel[] };
/** One rendered shot: the stored mp4 and how long the storyboard wants it to last. */
export type Shot = { key: string; durationMs: number };

const FAL = "https://queue.fal.run";

type Spec = { model: () => string; body: (p: StoryboardPanel) => Record<string, unknown> };

/** Pick the shortest length the model offers that still covers the panel. */
const pick = (ms: number, options: number[]) => options.find((s) => s * 1000 >= ms) ?? options[options.length - 1]!;

const prompt = (p: StoryboardPanel) => `${p.visual}. Camera: ${p.camera}. Vertical 9:16, no text, no subtitles.`;

/** Models run on fal.ai, so one key covers all three. Model ids can be changed in the backend .env when fal renames them. */
const SPECS: Record<string, Spec> = {
  kling: {
    model: () => env().falModelKling,
    body: (p) => ({ prompt: prompt(p), duration: String(pick(p.durationMs, [5, 10])), aspect_ratio: "9:16" }),
  },
  veo: {
    model: () => env().falModelVeo,
    body: (p) => ({ prompt: prompt(p), duration: "8s", aspect_ratio: "9:16", generate_audio: false }),
  },
  seedance: {
    model: () => env().falModelSeedance,
    body: (p) => ({ prompt: prompt(p), duration: String(pick(p.durationMs, [5, 10])), aspect_ratio: "9:16" }),
  },
};

async function fal<T>(url: string, key: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, headers: { authorization: `Key ${key}`, "content-type": "application/json", ...init.headers }, signal: AbortSignal.timeout(60_000) });
  const text = await res.text();
  if (!res.ok) throw new AppError(502, "render.provider_failed", `The video service said ${res.status}: ${text.slice(0, 200)}`);
  return JSON.parse(text) as T;
}

async function renderPanel(spec: Spec, key: string, panel: StoryboardPanel): Promise<Shot> {
  const sub = await fal<{ status_url: string; response_url: string }>(`${FAL}/${spec.model()}`, key, { method: "POST", body: JSON.stringify(spec.body(panel)) });
  const deadline = Date.now() + 12 * 60_000;
  for (;;) {
    const s = await fal<{ status: string }>(sub.status_url, key);
    if (s.status === "COMPLETED") break;
    if (s.status !== "IN_QUEUE" && s.status !== "IN_PROGRESS") throw new AppError(502, "render.provider_failed", `The video service stopped a shot: ${s.status}.`);
    if (Date.now() > deadline) throw new AppError(504, "render.timeout", "A shot took longer than 12 minutes. Try again.");
    await new Promise((r) => setTimeout(r, 4000));
  }
  const out = await fal<{ video?: { url?: string } }>(sub.response_url, key);
  const url = out.video?.url;
  if (!url) throw new AppError(502, "render.provider_failed", "The video service finished without a video.");
  const file = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!file.ok) throw new AppError(502, "render.provider_failed", "Could not download a rendered shot.");
  const saved = await saveFile(new Uint8Array(await file.arrayBuffer()), "mp4");
  return { key: saved.key, durationMs: panel.durationMs };
}

const FONT = () => process.env.SLIDE_FONT ?? "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";

/** Breaks text into lines of about `width` characters so it fits a 1080 px wide card. */
function wrap(text: string, width = 20): string {
  const lines: string[] = [];
  let line = "";
  for (const w of text.replace(/\s+/g, " ").trim().split(" ")) {
    if (line && (line + " " + w).length > width) {
      lines.push(line);
      line = w;
    } else line = line ? line + " " + w : w;
  }
  if (line) lines.push(line);
  return lines.slice(0, 9).join("\n");
}

const cardText = (p: StoryboardPanel) => p.overlayText.trim() || p.narration.trim() || p.visual.trim();

/** Built in: a colored card per panel with its text, no outside service. */
async function slidePanel(panel: StoryboardPanel, index: number): Promise<Shot> {
  const out = `${newId()}.mp4`;
  const txt = `${newId()}.txt`;
  await mkdir(dirname(path(txt)), { recursive: true });
  await writeFile(path(txt), wrap(cardText(panel)));
  const hues = ["#12203a", "#1d1b3a", "#10302b", "#3a1d24", "#2a2a12"];
  const sec = (panel.durationMs / 1000).toFixed(2);
  await ffmpeg([
    "-f", "lavfi", "-i", `color=c=${hues[index % hues.length]}:s=1080x1920:r=30:d=${sec}`,
    "-vf", `drawtext=fontfile=${FONT()}:textfile=${path(txt)}:fontcolor=white:fontsize=72:line_spacing=22:x=(w-text_w)/2:y=(h-text_h)/2,fade=t=in:st=0:d=0.4`,
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", path(out),
  ]);
  await Bun.file(path(txt)).delete().catch(() => {});
  return { key: out, durationMs: panel.durationMs };
}

/** The panel's picture becomes a shot with a slow zoom. The picture is the checked keyframe when there is one, otherwise it is made now. */
async function imagePanel(panel: StoryboardPanel, keyframeKey: string | undefined, make: () => Promise<Uint8Array>): Promise<Shot> {
  let still = keyframeKey;
  let temp = false;
  if (!still) {
    still = (await saveFile(await make(), "png")).key;
    temp = true;
  }
  const out = `${newId()}.mp4`;
  const frames = Math.max(1, Math.ceil((panel.durationMs / 1000) * 30));
  await ffmpeg([
    "-i", path(still),
    "-vf", `scale=1620:2880:force_original_aspect_ratio=increase,crop=1620:2880,zoompan=z='min(zoom+0.0007,1.15)':d=${frames}:s=1080x1920:fps=30`,
    "-frames:v", String(frames),
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p", path(out),
  ]);
  if (temp) await Bun.file(path(still)).delete().catch(() => {});
  return { key: out, durationMs: panel.durationMs };
}

/** Renders every panel, in order. Shots run one after another so a failure stops the spend early. */
export async function renderShots(r: ShotRequest, onShot?: (done: number, total: number) => Promise<void>): Promise<Shot[]> {
  const shots: Shot[] = [];
  const each = async (make: (p: StoryboardPanel, i: number) => Promise<Shot>) => {
    for (const [i, panel] of r.panels.entries()) {
      shots.push(await make(panel, i));
      await onShot?.(i + 1, r.panels.length);
    }
    return shots;
  };
  if (r.engine === "slides") return each((p, i) => (r.keyframes?.[p.id] ? imagePanel(p, r.keyframes[p.id], async () => new Uint8Array()) : slidePanel(p, i)));
  if (r.engine === "images") {
    const missing = r.panels.some((p) => !r.keyframes?.[p.id]);
    const model = r.imageModel?.trim();
    if (missing && !model) throw new AppError(409, "render.no_image_model", "Make the pictures in the Storyboard step, or enter the image model name on the Produce step, or switch to the built-in slideshow.");
    return each((p) => imagePanel(p, r.keyframes?.[p.id], () => makeImage(model!, imagePrompt(p.visual), { workspaceId: r.workspaceId, jobId: r.jobId })));
  }
  if (r.engine === "director" || r.engine === "remotion" || r.engine === "blender") {
    const d = { jobId: r.jobId, workspaceId: r.workspaceId, lengthSec: Math.round(r.panels.reduce((n, p) => n + p.durationMs, 0) / 1000), keyframes: r.keyframes, panels: r.panels };
    return r.engine === "director" ? directorShots(d, onShot) : r.engine === "remotion" ? remotionShots(d, onShot) : blenderShots(d, onShot);
  }
  const key = env().falKey;
  const spec = SPECS[r.engine];
  if (!spec) throw new AppError(409, "render.unknown_engine", `"${r.engine}" is not a known video engine.`);
  if (!key) throw new AppError(503, "render.engine_not_configured", "This engine needs a fal.ai API key. Add it under Integrations, Video engines, or pick the built-in slideshow.");
  return each((p) => renderPanel(spec, key, p));
}
