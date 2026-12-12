import { writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { env } from "../lib/env.ts";
import { AppError } from "../lib/errors.ts";
import { newId } from "../lib/http.ts";
import { sizeLabel } from "../lib/storage.ts";
import type { Shot } from "./engines.ts";

const root = () => resolve(process.cwd(), env().storageDir);
export const path = (key: string) => join(root(), key);

export async function ffmpeg(args: string[]): Promise<void> {
  let p;
  try {
    p = Bun.spawn(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", ...args], { stdout: "pipe", stderr: "pipe" });
  } catch {
    throw new AppError(503, "render.ffmpeg_missing", "ffmpeg is not installed on the server, so the shots cannot be joined into one video.");
  }
  const code = await p.exited;
  if (code !== 0) throw new AppError(500, "render.ffmpeg_failed", `Joining the shots failed: ${(await new Response(p.stderr).text()).slice(-300)}`);
}

/** Length of a stored audio file in seconds, or null when it cannot be read. */
export async function probeSeconds(key: string): Promise<number | null> {
  try {
    const p = Bun.spawn(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path(key)], { stdout: "pipe", stderr: "pipe" });
    const n = Number((await new Response(p.stdout).text()).trim());
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export type Effect = { key: string; atMs: number };
export type Narration = { text: string; ms: number };

const assTime = (ms: number) => {
  const cs = Math.round(ms / 10);
  return `${Math.floor(cs / 360000)}:${String(Math.floor(cs / 6000) % 60).padStart(2, "0")}:${String(Math.floor(cs / 100) % 60).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
};

/** Burned-in subtitles: each panel's narration is cut into short lines and timed across the panel, by word count. */
export function subtitleFile(timeline: Narration[]): string | null {
  const lines: string[] = [];
  let at = 0;
  for (const p of timeline) {
    const words = p.text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    const chunks: string[][] = [];
    for (let i = 0; i < words.length; i += 5) chunks.push(words.slice(i, i + 5));
    let used = 0;
    for (const c of chunks) {
      const from = at + (used / words.length) * p.ms;
      used += c.length;
      const to = at + (used / words.length) * p.ms;
      lines.push(`Dialogue: 0,${assTime(from)},${assTime(to)},Cap,,0,0,0,,${c.join(" ").replace(/[{}\\]/g, "")}`);
    }
    at += p.ms;
  }
  if (!lines.length) return null;
  return [
    "[Script Info]",
    "ScriptType: v4.00+",
    "PlayResX: 1080",
    "PlayResY: 1920",
    "WrapStyle: 0",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    "Style: Cap,DejaVu Sans,66,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,5,2,2,90,90,360,1",
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ...lines,
    "",
  ].join("\n");
}

/** Joins the shots in order at 1080x1920, then lays the voice-over and sound effects under them. The result ends when the last shot ends. */
export async function assembleVideo(shots: Shot[], voiceKey: string | null, effects: Effect[] = [], timeline: Narration[] = []): Promise<{ key: string; size: number; sizeLabel: string; seconds: number }> {
  if (!shots.length) throw new AppError(409, "render.no_shots", "There are no shots to join.");
  const total = shots.reduce((n, s) => n + s.durationMs, 0) / 1000;
  const inputs = shots.flatMap((s) => ["-i", path(s.key)]);
  const norm = shots.map(
    (s, i) =>
      `[${i}:v]trim=duration=${(s.durationMs / 1000).toFixed(2)},setpts=PTS-STARTPTS,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1[v${i}]`,
  );
  const joined = `${shots.map((_, i) => `[v${i}]`).join("")}concat=n=${shots.length}:v=1:a=0[v]`;
  const out = `${newId()}.mp4`;
  const ass = subtitleFile(timeline);
  const assKey = `${newId()}.ass`;
  if (ass) await writeFile(path(assKey), ass);
  const tracks = [...(voiceKey ? [{ key: voiceKey, atMs: 0 }] : []), ...effects];
  const audio = tracks.flatMap((t) => ["-i", path(t.key)]);
  const mix = tracks.map((t, i) => `[${shots.length + i}:a]adelay=${Math.round(t.atMs)}|${Math.round(t.atMs)},volume=${voiceKey && i === 0 ? 1 : 0.7}[a${i}]`);
  const mixed = tracks.length ? `${tracks.map((_, i) => `[a${i}]`).join("")}amix=inputs=${tracks.length}:normalize=0:duration=longest[a]` : "";
  const map = tracks.length ? ["-map", "[v]", "-map", "[a]", "-t", total.toFixed(2), "-c:a", "aac", "-b:a", "160k"] : ["-map", "[v]", "-an"];
  await ffmpeg([
    ...inputs,
    ...audio,
    "-filter_complex",
    [...norm, ass ? joined.replace("[v]", "[vj]") + `;[vj]subtitles=${path(assKey)}[v]` : joined, ...mix, ...(mixed ? [mixed] : [])].join(";"),
    ...map,
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    path(out),
  ]);
  if (ass) await Bun.file(path(assKey)).delete().catch(() => {});
  const size = Bun.file(path(out)).size;
  return { key: out, size, sizeLabel: sizeLabel(size), seconds: Math.round(total) };
}
