import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { StoryboardPanel } from "@booq/api-types";
import { directPanels, type Direction } from "../lib/ai/tasks.ts";
import { env } from "../lib/env.ts";
import { AppError } from "../lib/errors.ts";
import { newId } from "../lib/http.ts";
import { log } from "../lib/log.ts";
import { ffmpeg, path } from "./assemble.ts";

export type Shot = { key: string; durationMs: number };
export type DirectedRequest = {
  jobId: string;
  workspaceId: string;
  lengthSec: number;
  keyframes?: Record<string, string>;
  panels: StoryboardPanel[];
};

const FONT = () => process.env.SLIDE_FONT ?? "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
const textOf = (p: StoryboardPanel) => p.overlayText.trim();

function wrap(text: string, width = 22): string {
  const lines: string[] = [];
  let line = "";
  for (const w of text.replace(/\s+/g, " ").trim().split(" ")) {
    if (line && (line + " " + w).length > width) {
      lines.push(line);
      line = w;
    } else line = line ? line + " " + w : w;
  }
  if (line) lines.push(line);
  return lines.slice(0, 6).join("\n");
}

/** zoompan expressions for each move. `n` is the frame count of the shot. */
function motionFilter(motion: Direction["motion"], n: number): string {
  const cx = "x='iw/2-(iw/zoom/2)'";
  const cy = "y='ih/2-(ih/zoom/2)'";
  switch (motion) {
    case "zoom_in":
      return `zoompan=z='min(zoom+0.0009,1.2)':${cx}:${cy}:d=${n}:s=1080x1920:fps=30`;
    case "zoom_out":
      return `zoompan=z='if(eq(on,0),1.2,max(zoom-0.0009,1.0))':${cx}:${cy}:d=${n}:s=1080x1920:fps=30`;
    case "pan_left":
      return `zoompan=z=1.15:x='(iw-iw/zoom)*(1-on/${n})':${cy}:d=${n}:s=1080x1920:fps=30`;
    case "pan_right":
      return `zoompan=z=1.15:x='(iw-iw/zoom)*on/${n}':${cy}:d=${n}:s=1080x1920:fps=30`;
    case "pan_up":
      return `zoompan=z=1.15:${cx}:y='(ih-ih/zoom)*(1-on/${n})':d=${n}:s=1080x1920:fps=30`;
    default:
      return `zoompan=z=1:${cx}:${cy}:d=${n}:s=1080x1920:fps=30`;
  }
}

const Y = { top: "h*0.12", center: "(h-text_h)/2", bottom: "h*0.70" } as const;

/** One directed shot with ffmpeg: the move, the cut and the text come from the model's direction. */
export async function directedShot(panel: StoryboardPanel, still: string | undefined, d: Direction): Promise<Shot> {
  const out = `${newId()}.mp4`;
  const txt = `${newId()}.txt`;
  const sec = panel.durationMs / 1000;
  const frames = Math.max(1, Math.ceil(sec * 30));
  const text = textOf(panel);
  await mkdir(dirname(path(txt)), { recursive: true });
  if (text) await writeFile(path(txt), wrap(text));
  const draw = text
    ? `,drawtext=fontfile=${FONT()}:textfile=${path(txt)}:fontcolor=white:fontsize=68:line_spacing=18:box=1:boxcolor=black@0.45:boxborderw=26:x=(w-text_w)/2:y=${Y[d.textPosition]}:alpha='min(1,t/0.4)'`
    : "";
  const fade = d.transition === "fade" ? `,fade=t=in:st=0:d=0.3,fade=t=out:st=${Math.max(0, sec - 0.3).toFixed(2)}:d=0.3` : "";
  const enc = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p", path(out)];
  if (still)
    await ffmpeg(["-i", path(still), "-vf", `scale=1620:2880:force_original_aspect_ratio=increase,crop=1620:2880,${motionFilter(d.motion, frames)}${draw}${fade}`, "-frames:v", String(frames), ...enc]);
  else
    await ffmpeg(["-f", "lavfi", "-i", `color=c=${d.accent}:s=1080x1920:r=30:d=${sec.toFixed(2)}`, "-vf", `${draw.replace(/^,/, "") || "null"}${fade}`, ...enc]);
  await rm(path(txt), { force: true });
  return { key: out, durationMs: panel.durationMs };
}

/** AI director engine: the model plans every shot, ffmpeg renders them. */
export async function directorShots(r: DirectedRequest, onShot?: (done: number, total: number) => Promise<void>): Promise<Shot[]> {
  const plan = await directPanels({ workspaceId: r.workspaceId, jobId: r.jobId }, r.panels, { lengthSec: r.lengthSec });
  const by = new Map(plan.map((d) => [d.id, d]));
  const shots: Shot[] = [];
  for (const [i, p] of r.panels.entries()) {
    shots.push(await directedShot(p, r.keyframes?.[p.id], by.get(p.id)!));
    await onShot?.(i + 1, r.panels.length);
  }
  return shots;
}

/** Runs a program, collecting its output. Throws with the tail of the output when it fails. */
async function runTool(cmd: string[], cwd: string, timeoutMs: number, what: string): Promise<void> {
  let p;
  try {
    const extra = env().renderPath;
    p = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe", env: { ...process.env, ...(extra ? { PATH: `${extra}:${process.env.PATH ?? ""}` } : {}) } });
  } catch {
    throw new AppError(503, "render.engine_not_configured", `${what} could not be started on this server.`);
  }
  const timer = setTimeout(() => p.kill(), timeoutMs);
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  clearTimeout(timer);
  if (code !== 0) {
    log("render.tool_failed", { what, code, tail: (err || out).slice(-400) }, "error");
    throw new AppError(502, "render.provider_failed", `${what} failed: ${(err || out).trim().split("\n").slice(-2).join(" ").slice(0, 240) || `exit code ${code}`}`);
  }
}

const propsOf = (r: DirectedRequest, plan: Direction[], copyTo: (key: string) => Promise<string>) =>
  Promise.all(
    r.panels.map(async (p, i) => ({
      id: p.id,
      image: r.keyframes?.[p.id] ? await copyTo(r.keyframes[p.id]!) : null,
      text: textOf(p),
      frames: Math.max(1, Math.round((p.durationMs / 1000) * 30)),
      motion: plan[i]!.motion,
      transition: plan[i]!.transition,
      textPosition: plan[i]!.textPosition,
      accent: plan[i]!.accent,
    })),
  );

/** Remotion engine: one animated React composition for the whole video, rendered on the render machine. */
export async function remotionShots(r: DirectedRequest, onShot?: (done: number, total: number) => Promise<void>): Promise<Shot[]> {
  const dir = env().remotionDir;
  if (!dir) throw new AppError(503, "render.engine_not_configured", "The Remotion engine is not set up. Install it as described in booq-render/README.md and set REMOTION_DIR, or pick another engine.");
  const root = resolve(dir);
  if (!(await stat(join(root, "src", "index.ts")).catch(() => null))) throw new AppError(503, "render.engine_not_configured", "REMOTION_DIR does not point to the booq Remotion project.");
  const plan = await directPanels({ workspaceId: r.workspaceId, jobId: r.jobId }, r.panels, { lengthSec: r.lengthSec });
  const job = `job-${newId()}`;
  const pub = join(root, "public", job);
  await mkdir(pub, { recursive: true });
  try {
    const props = await propsOf(r, plan, async (key) => {
      await Bun.write(join(pub, key), Bun.file(path(key)));
      return `${job}/${key}`;
    });
    const propsFile = join(pub, "props.json");
    await writeFile(propsFile, JSON.stringify({ panels: props }));
    const out = `${newId()}.mp4`;
    await runTool(["npx", "remotion", "render", "src/index.ts", "Main", path(out), `--props=${propsFile}`, "--concurrency=1", "--log=error"], root, 25 * 60_000, "Remotion");
    await onShot?.(r.panels.length, r.panels.length);
    return [{ key: out, durationMs: r.panels.reduce((n, p) => n + p.durationMs, 0) }];
  } finally {
    await rm(pub, { recursive: true, force: true });
  }
}

/** Blender engine: each picture is a plane in a 3D scene with a camera move, rendered on the render machine. */
export async function blenderShots(r: DirectedRequest, onShot?: (done: number, total: number) => Promise<void>): Promise<Shot[]> {
  const bin = env().blenderBin;
  if (!bin) throw new AppError(503, "render.engine_not_configured", "The Blender engine is not set up. Install it as described in booq-render/README.md and set BLENDER_BIN, or pick another engine.");
  const plan = await directPanels({ workspaceId: r.workspaceId, jobId: r.jobId }, r.panels, { lengthSec: r.lengthSec });
  const props = await propsOf(r, plan, async (key) => path(key));
  const propsFile = path(`${newId()}.json`);
  await mkdir(dirname(propsFile), { recursive: true });
  await writeFile(propsFile, JSON.stringify({ panels: props }));
  const script = resolve(import.meta.dir, "..", "..", "..", "booq-render", "blender", "scene.py");
  const out = `${newId()}.mp4`;
  try {
    const raw = `${newId()}.mp4`;
    await runTool([bin, "-b", "-P", script, "--", propsFile, path(raw)], dirname(script), 40 * 60_000, "Blender");
    await ffmpeg(["-i", path(raw), "-vf", "scale=1080:1920:flags=lanczos,fps=30", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", path(out)]);
    await rm(path(raw), { force: true });
  } finally {
    await rm(propsFile, { force: true });
  }
  await onShot?.(r.panels.length, r.panels.length);
  return [{ key: out, durationMs: r.panels.reduce((n, p) => n + p.durationMs, 0) }];
}
