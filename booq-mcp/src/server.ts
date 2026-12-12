import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { basename } from "node:path";
import { api, BooqError, resolveJob, resolveShort, upload } from "./client.ts";

const STAGES = ["Ideas", "Scripting", "Producing", "Needs revision", "Ready to post", "Scheduled", "Published"] as const;
const PLATFORMS = ["TikTok", "Instagram", "YouTube", "Facebook", "Threads", "X"] as const;
const LENGTHS = [15, 30, 45, 60, 90, 120, 180] as const;
const CAMERAS = ["Close-up", "Medium", "Wide", "Overhead", "Pan", "Tilt"] as const;
// "publish" is left out on purpose: posting goes through a person's approval in booq.
const JOB_TYPES = ["create_video", "re_render", "voice_over", "captions", "thumbnail", "script_generate", "research", "export"] as const;
const SCOPES = ["full", "hook", "beat", "shot"] as const;

const shortRef = z.string().describe("Short id, either the display id such as S-101 or the internal id.");
const lengthSec = z.union(LENGTHS.map((n) => z.literal(n)) as unknown as [z.ZodLiteral<15>, z.ZodLiteral<30>, ...z.ZodLiteral<number>[]]).describe(`Length in seconds: ${LENGTHS.join(", ")}.`);
const beat = z.object({ kind: z.enum(["Hook", "Beat", "CTA"]), text: z.string().min(1) });
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const ok = (v: unknown) => ({ content: [{ type: "text" as const, text: typeof v === "string" ? v : JSON.stringify(v, null, 2) }] });

/** Every tool returns booq's own error text to the model instead of crashing the connection. */
const tool =
  <A>(fn: (a: A) => Promise<unknown>) =>
  async (a: A) => {
    try {
      return ok(await fn(a));
    } catch (e) {
      const msg = e instanceof BooqError ? (e.status ? `booq ${e.status}: ${e.message}` : e.message) : (e as Error).message;
      return { isError: true, content: [{ type: "text" as const, text: msg }] };
    }
  };

export function buildServer() {
  const server = new McpServer(
    { name: "booq", version: "0.1.0" },
    {
      instructions: [
        "booq is a short-video CRM (TikTok, Reels, YouTube Shorts). These tools read and change the real pipeline of one workspace.",
        "Ground every claim in tool results; never invent shorts, numbers or dates.",
        "If you made a video yourself, upload_video puts it in booq as a ready-to-post short; review_video then tells you what to fix, and you upload the improved version with shortId. Typical flow: create_short, then write_script (you write the beats yourself) or generate_script (booq's own AI writes them), generate_storyboard, then create_job create_video.",
        "Posting, approving a storyboard and spending decisions stay with the human in the booq app.",
      ].join("\n"),
    },
  );

  /* ---------- read ---------- */

  server.registerTool(
    "booq_overview",
    { description: "Who you are connected as, plus pipeline counts by stage and job counts by status. Start here.", inputSchema: {} },
    tool(async () => {
      const [me, shorts, jobs] = await Promise.all([
        api<{ name: string; email: string }>("GET", "/me"),
        api<{ data: { stage: string }[] }>("GET", "/shorts?limit=200"),
        api<{ data: { status: string }[] }>("GET", "/jobs?limit=200"),
      ]);
      const count = (xs: string[]) => xs.reduce<Record<string, number>>((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {});
      return { user: me, shortsByStage: count(shorts.data.map((s) => s.stage)), jobsByStatus: count(jobs.data.map((j) => j.status)) };
    }),
  );

  server.registerTool(
    "list_shorts",
    { description: "List shorts in the pipeline, newest first.", inputSchema: { stage: z.enum(STAGES).optional(), search: z.string().optional().describe("Matches the title."), limit: z.number().int().min(1).max(200).optional() } },
    tool(async ({ stage, search, limit }: { stage?: string; search?: string; limit?: number }) => {
      const p = new URLSearchParams();
      if (stage) p.set("stage", stage);
      if (search) p.set("q", search);
      p.set("limit", String(limit ?? 40));
      const r = await api<{ data: Record<string, unknown>[] }>("GET", `/shorts?${p}`);
      return r.data.map((s) => ({ id: s.id, displayId: s.displayId, title: s.title, series: s.series, stage: s.stage, platforms: s.platforms, lengthSec: s.lengthSec, dueDate: s.dueDate }));
    }),
  );

  server.registerTool(
    "get_short",
    { description: "One short in full: stage, notes, current job, latest script and posts.", inputSchema: { id: shortRef } },
    tool(async ({ id }: { id: string }) => api("GET", `/shorts/${await resolveShort(id)}`)),
  );

  server.registerTool(
    "get_script",
    { description: "Script versions of a short, newest first. Each beat has kind, time and text.", inputSchema: { id: shortRef } },
    tool(async ({ id }: { id: string }) => api("GET", `/shorts/${await resolveShort(id)}/script`)),
  );

  server.registerTool(
    "get_storyboard",
    { description: "The storyboard of a short: status, version and panels (narration, visual, camera, duration, picture).", inputSchema: { id: shortRef } },
    tool(async ({ id }: { id: string }) => api("GET", `/shorts/${await resolveShort(id)}/storyboard`)),
  );

  server.registerTool(
    "list_jobs",
    { description: "Recent jobs with status, progress and any error.", inputSchema: { status: z.string().optional().describe("queued, running, waiting_provider, paused, failed, done or canceled."), shortId: shortRef.optional(), limit: z.number().int().min(1).max(200).optional() } },
    tool(async ({ status, shortId, limit }: { status?: string; shortId?: string; limit?: number }) => {
      const p = new URLSearchParams({ limit: String(limit ?? 30) });
      if (status) p.set("status", status);
      if (shortId) p.set("shortId", await resolveShort(shortId));
      return (await api<{ data: unknown[] }>("GET", `/jobs?${p}`)).data;
    }),
  );

  server.registerTool(
    "get_job",
    { description: "One job with its steps, revisions and latest log lines. Use it to follow a render.", inputSchema: { id: z.string().describe("Job id or display id such as JOB-1001.") } },
    tool(async ({ id }: { id: string }) => api("GET", `/jobs/${await resolveJob(id)}`)),
  );

  server.registerTool(
    "calendar",
    { description: "Posts scheduled between two dates (default: the next 14 days).", inputSchema: { from: z.string().optional().describe("ISO date."), to: z.string().optional().describe("ISO date.") } },
    tool(async ({ from, to }: { from?: string; to?: string }) => {
      const p = new URLSearchParams({ from: from ?? new Date().toISOString(), to: to ?? new Date(Date.now() + 14 * 864e5).toISOString() });
      return (await api<{ data: unknown[] }>("GET", `/posts?${p}`)).data;
    }),
  );

  server.registerTool(
    "analytics",
    { description: "Analytics overview for the workspace's connected accounts.", inputSchema: {} },
    tool(async () => api("GET", "/analytics")),
  );

  /* ---------- generate and change ---------- */

  server.registerTool(
    "create_short",
    {
      description: "Add a short to the pipeline. With generate_script, booq's own AI also starts writing the script as a background job.",
      inputSchema: {
        title: z.string().min(1),
        lengthSec,
        series: z.string().optional(),
        platforms: z.array(z.enum(PLATFORMS)).optional(),
        stage: z.enum(STAGES).optional().describe("Defaults to Ideas."),
        dueDate: date.optional(),
        notes: z.string().optional().describe("The agreed concept: hook, angle, audience, key beats."),
        generate_script: z.boolean().optional(),
      },
    },
    tool(async (a: { title: string; lengthSec: number; series?: string; platforms?: string[]; stage?: string; dueDate?: string; notes?: string; generate_script?: boolean }) => {
      const s = await api<{ id: string }>("POST", "/shorts", { title: a.title, lengthSec: a.lengthSec, series: a.series, platforms: a.platforms ?? [], stage: a.stage, dueDate: a.dueDate, generateScript: a.generate_script });
      if (a.notes) return api("PATCH", `/shorts/${s.id}`, { notes: a.notes });
      return s;
    }),
  );

  server.registerTool(
    "update_short",
    {
      description: "Edit a short's fields or move its stage. Allowed moves follow the pipeline; scheduling happens in the booq Composer.",
      inputSchema: {
        id: shortRef,
        title: z.string().optional(),
        series: z.string().nullable().optional(),
        stage: z.enum(STAGES).optional(),
        platforms: z.array(z.enum(PLATFORMS)).optional(),
        lengthSec: lengthSec.optional(),
        dueDate: date.nullable().optional(),
        notes: z.string().optional(),
        tags: z.array(z.string()).optional(),
        revisionNote: z.string().nullable().optional(),
      },
    },
    tool(async ({ id, ...patch }: { id: string } & Record<string, unknown>) => api("PATCH", `/shorts/${await resolveShort(id)}`, patch)),
  );

  server.registerTool(
    "write_script",
    {
      description: "Save a script that you wrote yourself as a new version. The first beat must be a Hook. Use this when you are the writer; use generate_script to let booq's AI write it.",
      inputSchema: { id: shortRef, beats: z.array(beat).min(1) },
    },
    tool(async ({ id, beats }: { id: string; beats: { kind: string; text: string }[] }) => api("PUT", `/shorts/${await resolveShort(id)}/script`, { beats })),
  );

  server.registerTool(
    "generate_script",
    {
      description: "Have booq's configured AI write the script from the short's title, notes and references. Saves a new version.",
      inputSchema: { id: shortRef, topic: z.string().optional(), tone: z.string().optional(), notes: z.string().optional(), lengthSec: lengthSec.optional() },
    },
    tool(async ({ id, ...v }: { id: string } & Record<string, unknown>) => api("POST", `/shorts/${await resolveShort(id)}/script/generate`, v)),
  );

  server.registerTool(
    "rewrite_script_beat",
    {
      description: "Have booq's AI rewrite one beat of the latest script. Index 0 is the Hook.",
      inputSchema: { id: shortRef, index: z.number().int().min(0), instruction: z.string().min(1) },
    },
    tool(async ({ id, index, instruction }: { id: string; index: number; instruction: string }) => api("POST", `/shorts/${await resolveShort(id)}/script/rewrite`, { index, instruction })),
  );

  server.registerTool(
    "generate_storyboard",
    { description: "Plan a storyboard from the latest script (needs a script) and start its pictures. Replaces the current draft panels with a new version.", inputSchema: { id: shortRef } },
    tool(async ({ id }: { id: string }) => api("POST", `/shorts/${await resolveShort(id)}/storyboard/generate`, {})),
  );

  server.registerTool(
    "save_storyboard",
    {
      description: "Replace the storyboard panels with ones you wrote. Read get_storyboard first and send every panel back, keeping the ids of panels you keep. A new panel needs a unique id string.",
      inputSchema: {
        id: shortRef,
        panels: z.array(z.object({
          id: z.string(),
          beat: z.enum(["Hook", "Beat", "CTA"]),
          narration: z.string(),
          visual: z.string().describe("What the viewer sees."),
          camera: z.enum(CAMERAS),
          durationMs: z.number().min(500),
          overlayText: z.string().default(""),
          locked: z.boolean().default(false),
          keyframeAssetId: z.string().nullable().optional(),
        })),
      },
    },
    tool(async ({ id, panels }: { id: string; panels: unknown[] }) => api("PUT", `/shorts/${await resolveShort(id)}/storyboard`, { panels })),
  );

  server.registerTool(
    "regenerate_panel",
    { description: "Have booq's AI re-plan one unlocked storyboard panel.", inputSchema: { id: shortRef, panelId: z.string() } },
    tool(async ({ id, panelId }: { id: string; panelId: string }) => api("POST", `/shorts/${await resolveShort(id)}/storyboard/panels/${panelId}/regenerate`, {})),
  );

  server.registerTool(
    "create_job",
    {
      description: "Queue background work: create_video renders the short (needs an approved storyboard), voice_over, captions, thumbnail, script_generate and so on. Returns the job; follow it with get_job.",
      inputSchema: { type: z.enum(JOB_TYPES), shortId: shortRef.optional().describe("Required for every type except research and export."), engine: z.string().optional().describe("Render engine, only for create_video and re_render.") },
    },
    tool(async ({ type, shortId, engine }: { type: string; shortId?: string; engine?: string }) =>
      api("POST", "/jobs", { type, shortId: shortId ? await resolveShort(shortId) : undefined, engine })),
  );

  server.registerTool(
    "request_revision",
    {
      description: "Ask for changes to a finished or running job. Scope limits what is redone: hook, beat, shot or full.",
      inputSchema: { jobId: z.string(), instruction: z.string().min(1), scope: z.enum(SCOPES).optional() },
    },
    tool(async ({ jobId, instruction, scope }: { jobId: string; instruction: string; scope?: string }) =>
      api("POST", `/jobs/${await resolveJob(jobId)}/revisions`, { instruction, scope: scope ?? "full" })),
  );

  server.registerTool(
    "retry_job",
    { description: "Retry a failed job.", inputSchema: { jobId: z.string() } },
    tool(async ({ jobId }: { jobId: string }) => api("POST", `/jobs/${await resolveJob(jobId)}:retry`, {})),
  );

  server.registerTool(
    "cancel_job",
    { description: "Cancel a queued or running job.", inputSchema: { jobId: z.string() } },
    tool(async ({ jobId }: { jobId: string }) => api("POST", `/jobs/${await resolveJob(jobId)}:cancel`, {})),
  );

  server.registerTool(
    "upload_video",
    {
      description:
        "Upload a finished video you made yourself (mp4, mov or webm, up to 200 MB) into booq. It becomes a short in 'Ready to post' with the file as its final video, so scheduling, captions and publishing are managed in booq. Give either path (a file on the machine running this server) or url (a direct download link). Posting itself stays with a person in the app.",
      inputSchema: {
        path: z.string().optional().describe("Absolute path of the video file on this machine."),
        url: z.string().url().optional().describe("Direct link to the video file."),
        title: z.string().min(1).describe("Title of the short."),
        caption: z.string().optional().describe("Caption or notes to keep with the short."),
        platforms: z.array(z.enum(PLATFORMS)).optional().describe("Platforms it is meant for."),
        series: z.string().optional(),
        shortId: shortRef.optional().describe("Upload this as the NEW VERSION of an existing short (after a review asked for changes). It replaces the final video."),
      },
    },
    tool(async ({ path, url, title, caption, platforms, series, shortId }: { path?: string; url?: string; title: string; caption?: string; platforms?: string[]; series?: string; shortId?: string }) => {
      if (!path === !url) throw new BooqError(0, "Give exactly one of path or url.");
      let blob: Blob;
      let name: string;
      if (path) {
        const f = Bun.file(path);
        if (!(await f.exists())) throw new BooqError(0, `No file at ${path} on the machine running the booq MCP server.`);
        blob = f;
        name = basename(path);
      } else {
        const res = await fetch(url!, { signal: AbortSignal.timeout(300_000) }).catch(() => null);
        if (!res?.ok) throw new BooqError(0, "The video link could not be downloaded.");
        blob = await res.blob();
        name = basename(new URL(url!).pathname) || "video.mp4";
      }
      if (!/\.(mp4|mov|webm)$/i.test(name)) name = `${name.replace(/\.[^.]*$/, "")}.mp4`;
      const form = new FormData();
      form.set("file", blob, name);
      form.set("title", title);
      if (caption) form.set("caption", caption);
      if (platforms?.length) form.set("platforms", platforms.join(","));
      if (series) form.set("series", series);
      if (shortId) form.set("shortId", await resolveShort(shortId));
      return upload("/shorts/import", form);
    }),
  );

  server.registerTool(
    "review_video",
    {
      description:
        "Have booq's AI watch the final video of a short (frames plus measured facts such as size and sound) and say what is weak: hook, pacing, visuals, text, audio, call to action, brand fit. Returns a score, a list of issues with time and exact fix, and a revisionBrief. Read the issues, remake the video to fix them, then upload_video again with shortId. The short moves to 'Needs revision' when the review says revise.",
      inputSchema: { id: shortRef, ai: z.string().optional().describe("Optional booq model key, as in generate_script.") },
    },
    tool(async ({ id, ai }: { id: string; ai?: string }) => api("POST", `/shorts/${await resolveShort(id)}/review`, ai ? { ai } : {})),
  );

  server.registerTool(
    "get_review",
    { description: "The latest review of a short's video, without running a new one. Null when it was never reviewed.", inputSchema: { id: shortRef } },
    tool(async ({ id }: { id: string }) => (await api<{ data: unknown }>("GET", `/shorts/${await resolveShort(id)}/review`)).data),
  );

  return server;
}
