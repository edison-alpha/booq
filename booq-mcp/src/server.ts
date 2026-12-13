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

const STATUS_NOTE = "A status name of that project, for example Backlog, To do, In progress, In review, Done or Complete. Each project can have its own; list_projects shows them.";
const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
/** The video generation tools stay in the code but are off until the server runs with BOOQ_GENERATE=1. */
const GENERATE = process.env.BOOQ_GENERATE === "1";
const GENERATE_TOOLS = new Set([
  "booq_overview", "list_shorts", "get_short", "get_script", "get_storyboard", "list_jobs", "get_job", "calendar", "analytics", "create_short", "update_short",
  "write_script", "generate_script", "rewrite_script_beat", "generate_storyboard", "save_storyboard", "regenerate_panel", "create_job", "request_revision",
  "retry_job", "cancel_job", "upload_video", "prepare_upload", "review_video", "get_review",
]);
const taskRef = z.string().describe("Task id such as T-12, or the internal id.");

async function taskId(ref: string): Promise<string> {
  if (!/^T-\d+$/i.test(ref)) return ref;
  const list = await api<{ data: { id: string; displayId: string }[] }>("GET", "/tasks");
  const hit = list.data.find((t) => t.displayId.toLowerCase() === ref.toLowerCase());
  if (!hit) throw new BooqError(404, `No task ${ref} in this workspace.`);
  return hit.id;
}

/** The end time for an event of a given length, written the way the start was (with or without an offset). */
async function endAfter(startsAt: string, minutes: number): Promise<string> {
  const hasZone = /(Z|[+-]\d{2}:\d{2})$/.test(startsAt);
  if (hasZone) return new Date(new Date(startsAt).getTime() + minutes * 60_000).toISOString();
  // A wall-clock time: add the minutes on the same clock, no timezone needed.
  const t = new Date(`${startsAt.length === 16 ? `${startsAt}:00` : startsAt}Z`);
  return new Date(t.getTime() + minutes * 60_000).toISOString().slice(0, 19);
}

async function projectId(ref: string): Promise<string> {
  const list = await api<{ data: { id: string; displayId: string; name: string }[] }>("GET", "/projects");
  const hit = list.data.find((p) => p.id === ref || p.displayId.toLowerCase() === ref.toLowerCase() || p.name.toLowerCase() === ref.toLowerCase());
  if (!hit) throw new BooqError(404, `No project "${ref}". Call list_projects.`);
  return hit.id;
}

async function memberId(ref: string): Promise<string> {
  const list = await api<{ data: { id: string; name: string; email: string }[] }>("GET", "/members");
  const r = ref.toLowerCase();
  const hit = list.data.find((m) => m.id === ref || m.email.toLowerCase() === r || m.name.toLowerCase() === r);
  if (!hit) throw new BooqError(404, `No member "${ref}" in this workspace.`);
  return hit.id;
}

/** A file given as a local path, a link or base64, as a Blob with a name. */
async function fileFrom(a: { path?: string; url?: string; data?: string; filename?: string }): Promise<{ blob: Blob; name: string }> {
  if ([a.path, a.url, a.data].filter(Boolean).length !== 1) throw new BooqError(0, "Give exactly one of path, url or data.");
  if (a.data) return { blob: new Blob([Buffer.from(a.data, "base64")]), name: a.filename || "file.bin" };
  if (a.path) {
    const f = Bun.file(a.path);
    if (!(await f.exists())) throw new BooqError(0, `No file at ${a.path} on the machine running the booq MCP server.`);
    return { blob: f, name: basename(a.path) };
  }
  const res = await fetch(a.url!, { signal: AbortSignal.timeout(300_000) }).catch(() => null);
  if (!res?.ok) throw new BooqError(0, "The link could not be downloaded.");
  return { blob: await res.blob(), name: a.filename || basename(new URL(a.url!).pathname) || "file.bin" };
}

export function buildServer() {
  const server = new McpServer(
    { name: "booq", version: "0.1.0" },
    {
      instructions: [
        GENERATE ? "booq is a short-video CRM (TikTok, Reels, YouTube Shorts). These tools read and change the real pipeline of one workspace." : "booq is a project management tool for a video team. These tools read and change the real projects, tasks, comments and attachments of one workspace.",
        "Ground every claim in tool results; never invent shorts, numbers or dates.",
        GENERATE ? "If you made a video yourself, prepare_upload gives a curl command that sends the file straight to booq; review_video then tells you what to fix, and you upload the improved version with shortId. Typical flow: create_short, then write_script, generate_storyboard, then create_job create_video." : "Typical flow: workspace_overview, list_tasks, then create_task or update_task. Attach a finished video with prepare_task_upload (curl straight to booq) or attach_file, run review_task_video, then turn the issues into comments or new tasks and re-attach the fixed version.",
        "Schedules live in booq itself: create_event puts something in the calendar and booq reminds the team in its notifications. Google Calendar is only an optional copy.",
        "Posting, approving a storyboard and spending decisions stay with the human in the booq app.",
      ].join("\n"),
    },
  );

  const generated: { remove(): void }[] = [];
  const register = server.registerTool.bind(server) as (name: string, ...rest: unknown[]) => { remove(): void };
  (server as unknown as { registerTool: unknown }).registerTool = (name: string, ...rest: unknown[]) => {
    const t = register(name, ...rest);
    if (GENERATE_TOOLS.has(name)) generated.push(t);
    return t;
  };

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
        "Upload a finished video you made yourself (mp4, mov or webm, up to 200 MB) into booq. For a file on a machine you can run shell commands on, prefer prepare_upload (it sends the file straight to booq with curl, no hosting step) unless this server runs on that same machine. It becomes a short in 'Ready to post' with the file as its final video, so scheduling, captions and publishing are managed in booq. Give either path (a file on the machine running this server) or url (a direct download link). Posting itself stays with a person in the app.",
      inputSchema: {
        path: z.string().optional().describe("Absolute path of the video file on this machine."),
        url: z.string().url().optional().describe("Direct link to the video file."),
        data: z.string().optional().describe("The video itself as base64, only for small files (a few MB); larger files should use prepare_upload."),
        filename: z.string().optional().describe("File name with extension, used with data."),
        title: z.string().min(1).describe("Title of the short."),
        caption: z.string().optional().describe("Caption or notes to keep with the short."),
        platforms: z.array(z.enum(PLATFORMS)).optional().describe("Platforms it is meant for."),
        series: z.string().optional(),
        shortId: shortRef.optional().describe("Upload this as the NEW VERSION of an existing short (after a review asked for changes). It replaces the final video."),
      },
    },
    tool(async ({ path, url, data, filename, title, caption, platforms, series, shortId }: { path?: string; url?: string; data?: string; filename?: string; title: string; caption?: string; platforms?: string[]; series?: string; shortId?: string }) => {
      if ([path, url, data].filter(Boolean).length !== 1) throw new BooqError(0, "Give exactly one of path, url or data. For a large file on your machine use prepare_upload.");
      let blob: Blob;
      let name: string;
      if (data) {
        blob = new Blob([Buffer.from(data, "base64")]);
        name = filename || "video.mp4";
      } else if (path) {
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
    "prepare_upload",
    {
      description:
        "Get a one-time booq upload address (valid 30 minutes, one file) and a ready curl command. Run the curl command in a shell on the machine that holds the video; the file goes straight to booq and becomes a short in 'Ready to post'. Use this instead of hosting the video somewhere first. The curl response is the created short as JSON (id, displayId). Pass shortId to upload a new version of an existing short.",
      inputSchema: {
        title: z.string().min(1),
        caption: z.string().optional(),
        platforms: z.array(z.enum(PLATFORMS)).optional(),
        series: z.string().optional(),
        shortId: shortRef.optional(),
      },
    },
    tool(async ({ title, caption, platforms, series, shortId }: { title: string; caption?: string; platforms?: string[]; series?: string; shortId?: string }) => {
      const t = await api<{ url: string; expiresInMinutes: number; curl: string }>("POST", "/uploads/ticket", {
        title,
        ...(caption ? { caption } : {}),
        ...(platforms?.length ? { platforms: platforms.join(",") } : {}),
        ...(series ? { series } : {}),
        ...(shortId ? { shortId: await resolveShort(shortId) } : {}),
      });
      return { ...t, next: "Replace /path/to/video.mp4 in the curl command with the real file path and run it in a shell. Then call review_video with the returned short id." };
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

  /* ---------- projects and tasks ---------- */

  server.registerTool(
    "workspace_overview",
    { description: "Who you are, the projects with how many tasks are done, and open tasks per status. Start here.", inputSchema: {} },
    tool(async () => {
      const [me, projects, tasks] = await Promise.all([api<{ name: string; email: string }>("GET", "/me"), api<{ data: { displayId: string; name: string; tasks: number; done: number; status: string }[] }>("GET", "/projects"), api<{ data: { status: string }[] }>("GET", "/tasks")]);
      const byStatus = tasks.data.reduce<Record<string, number>>((m, t) => ((m[t.status] = (m[t.status] ?? 0) + 1), m), {});
      return { user: me, projects: projects.data.filter((p) => p.status === "active").map((p) => ({ id: p.displayId, name: p.name, tasks: p.tasks, done: p.done })), tasksByStatus: byStatus };
    }),
  );

  server.registerTool(
    "list_projects",
    { description: "Projects of this workspace with task counts.", inputSchema: {} },
    tool(async () => (await api<{ data: Record<string, unknown>[] }>("GET", "/projects")).data.map((p) => ({ id: p.displayId, name: p.name, description: p.description, status: p.status, tasks: p.tasks, done: p.done }))),
  );

  server.registerTool(
    "create_project",
    { description: "Create a project.", inputSchema: { name: z.string().min(1), description: z.string().optional(), color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional() } },
    tool(async (v: { name: string; description?: string; color?: string }) => api("POST", "/projects", v)),
  );

  server.registerTool(
    "list_tasks",
    {
      description: "List tasks, ordered as on the board. Filter by project, status, assignee (name, email or 'me') or a word in the title.",
      inputSchema: { project: z.string().optional().describe("Project name or id like P-1."), status: z.string().optional().describe(STATUS_NOTE), assignee: z.string().optional(), search: z.string().optional(), mine: z.boolean().optional().describe("Only tasks assigned to the key's owner.") },
    },
    tool(async ({ project, status, assignee, search, mine }: { project?: string; status?: string; assignee?: string; search?: string; mine?: boolean }) => {
      const p = new URLSearchParams();
      if (project) p.set("project", await projectId(project));
      if (status) p.set("status", status);
      if (assignee && !mine) p.set("assignee", await memberId(assignee));
      if (search) p.set("q", search);
      if (mine) p.set("mine", "1");
      const r = await api<{ data: Record<string, unknown>[] }>("GET", `/tasks?${p}`);
      return r.data.map((t) => ({ id: t.displayId, title: t.title, project: t.projectName, status: t.status, priority: t.priority, assignee: t.assigneeName, due: t.dueDate, labels: t.labels, topic: t.topic, publications: t.publications, attachments: t.attachments, comments: t.comments }));
    }),
  );

  server.registerTool(
    "get_task",
    { description: "One task in full: description, comments and attachments, with the latest AI review of each attached video.", inputSchema: { id: taskRef } },
    tool(async ({ id }: { id: string }) => api("GET", `/tasks/${await taskId(id)}`)),
  );

  server.registerTool(
    "create_task",
    {
      description: "Create a task in a project.",
      inputSchema: { project: z.string().describe("Project name or id like P-1."), title: z.string().min(1), description: z.string().optional(), status: z.string().optional().describe(STATUS_NOTE), priority: z.enum(PRIORITIES).optional(), assignee: z.string().optional().describe("Member name or email."), dueDate: date.optional(), labels: z.array(z.string()).optional().describe("Tags."), topic: z.string().optional().describe("Groups related tasks, for example a series.") },
    },
    tool(async ({ project, assignee, ...rest }: { project: string; assignee?: string; title: string; description?: string; status?: string; priority?: string; dueDate?: string; labels?: string[]; topic?: string }) =>
      api("POST", "/tasks", { ...rest, projectId: await projectId(project), ...(assignee ? { assigneeId: await memberId(assignee) } : {}) })),
  );

  server.registerTool(
    "update_task",
    {
      description: "Change a task: title, description, status, priority, assignee ('none' clears it), due date ('none' clears it), labels, topic, where it is published, or move it to another project.",
      inputSchema: { id: taskRef, title: z.string().optional(), description: z.string().optional(), status: z.string().optional().describe(STATUS_NOTE), priority: z.enum(PRIORITIES).optional(), assignee: z.string().optional(), dueDate: z.string().optional(), labels: z.array(z.string()).optional(), topic: z.string().optional().describe("Groups related tasks. Empty string clears it."), publications: z.array(z.object({ platform: z.enum(["TikTok", "Instagram", "YouTube", "Facebook", "Threads", "X"]), state: z.enum(["planned", "published"]), url: z.string().optional() })).optional().describe("Where this content is planned or live. Replaces the whole list."), project: z.string().optional() },
    },
    tool(async ({ id, assignee, dueDate, project, ...rest }: { id: string; assignee?: string; dueDate?: string; project?: string; [k: string]: unknown }) =>
      api("PATCH", `/tasks/${await taskId(id)}`, {
        ...rest,
        ...(assignee !== undefined ? { assigneeId: assignee === "none" ? null : await memberId(assignee) } : {}),
        ...(dueDate !== undefined ? { dueDate: dueDate === "none" ? null : dueDate } : {}),
        ...(project ? { projectId: await projectId(project) } : {}),
      })),
  );

  /* ---------- schedule ---------- */

  const when = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/).describe("Date and time like 2026-12-14T09:00. Without an offset it is read in the workspace's timezone, which is how people there say the time.");
  const remind = z.number().int().min(0).max(40320).nullable().describe("Minutes before the start that booq sends a reminder to the notifications. 15 by default, null for no reminder.");
  const eventLine = (e: Record<string, unknown>) => ({ id: e.id, title: e.title, detail: e.detail || undefined, starts: e.startsLocal, startsAt: e.startsAt, endsAt: e.endsAt, remindMin: e.remindMin, task: e.taskDisplayId ?? undefined, onGoogleCalendar: e.onGoogle });

  server.registerTool(
    "list_events",
    {
      description: "List what is scheduled in booq's calendar, soonest first. Defaults to the next 14 days.",
      inputSchema: { from: when.optional(), to: when.optional().describe("End of the range. Defaults to 14 days after from.") },
    },
    tool(async ({ from, to }: { from?: string; to?: string }) => {
      const start = from ? new Date(from) : new Date();
      const p = new URLSearchParams({ from: from ?? start.toISOString() });
      p.set("to", to ?? new Date(start.getTime() + 14 * 864e5).toISOString());
      const r = await api<{ data: Record<string, unknown>[] }>("GET", `/events?${p}`);
      return r.data.map(eventLine);
    }),
  );

  server.registerTool(
    "create_event",
    {
      description: "Schedule something in booq's calendar, for example a shoot, a review call or a publishing slot. It reminds the team through the notifications; it is copied to Google Calendar only if the workspace connected one.",
      inputSchema: {
        title: z.string().min(1),
        startsAt: when,
        endsAt: when.optional().describe("Defaults to 30 minutes after the start. Give this or durationMin."),
        durationMin: z.number().int().min(1).max(10080).optional(),
        detail: z.string().optional(),
        remindMin: remind.optional(),
        task: taskRef.optional().describe("Link the event to a task, so the reminder opens it."),
      },
    },
    tool(async ({ task, durationMin, endsAt, startsAt, ...rest }: { title: string; startsAt: string; endsAt?: string; durationMin?: number; detail?: string; remindMin?: number | null; task?: string }) => {
      if (endsAt && durationMin) throw new BooqError(0, "Give endsAt or durationMin, not both.");
      const end = endsAt ?? (durationMin ? await endAfter(startsAt, durationMin) : undefined);
      return eventLine(await api("POST", "/events", { ...rest, startsAt, ...(end ? { endsAt: end } : {}), ...(task ? { taskId: await taskId(task) } : {}) }));
    }),
  );

  server.registerTool(
    "update_event",
    {
      description: "Move or change an event. Moving only startsAt keeps its length. A new time or reminder makes the reminder fire again.",
      inputSchema: {
        id: z.string().describe("Event id from list_events."),
        title: z.string().min(1).optional(),
        startsAt: when.optional(),
        endsAt: when.optional(),
        detail: z.string().optional(),
        remindMin: remind.optional(),
        task: z.string().optional().describe("A task id like T-12, or 'none' to unlink."),
      },
    },
    tool(async ({ id, task, ...rest }: { id: string; task?: string; [k: string]: unknown }) =>
      eventLine(await api("PATCH", `/events/${id}`, { ...rest, ...(task !== undefined ? { taskId: task === "none" ? null : await taskId(task) } : {}) }))),
  );

  server.registerTool(
    "delete_event",
    { description: "Remove an event from booq's calendar, and from Google Calendar if it was copied there.", inputSchema: { id: z.string().describe("Event id from list_events.") } },
    tool(async ({ id }: { id: string }) => {
      await api("DELETE", `/events/${id}`);
      return "Deleted.";
    }),
  );

  /* ---------- account growth ---------- */

  const count = z.number().int().min(0).optional();
  server.registerTool(
    "record_account_metrics",
    {
      description:
        "Send what you read off social accounts (followers, views, likes and so on). Each call stores timestamped readings; booq works out the growth itself and shows it live on its Growth page. Send only numbers you actually read, never estimates, and send them again whenever you read them again: growth needs at least two readings of the same account.",
      inputSchema: {
        readings: z
          .array(
            z.object({
              platform: z.enum(PLATFORMS),
              handle: z.string().min(1).describe("The account's handle, with or without @."),
              followers: count,
              following: count,
              posts: count.describe("How many posts the account has."),
              views: count.describe("Total views."),
              likes: count.describe("Total likes."),
              comments: count.describe("Total comments."),
              shares: count.describe("Total shares."),
              at: z.string().optional().describe("When you read it, as an ISO time with Z or an offset. Defaults to now."),
              note: z.string().optional(),
            }),
          )
          .min(1)
          .max(200),
      },
    },
    tool(async ({ readings }: { readings: Record<string, unknown>[] }) => api("POST", "/metrics", { readings })),
  );

  server.registerTool(
    "get_account_growth",
    {
      description:
        "How the social accounts are growing, worked out by booq from the readings: latest numbers, change over the range (amount, percent and per day), totals across accounts, and a few plain-language insights. Use it to decide what to do next, for example which account is stalling.",
      inputSchema: { range: z.enum(["1h", "24h", "7d", "30d", "90d"]).optional().describe("Defaults to 7d.") },
    },
    tool(async ({ range }: { range?: string }) => {
      const g = await api<{ range: string; updatedAt: string | null; totals: unknown; insights: string[]; accounts: Record<string, unknown>[] }>("GET", `/growth?range=${range ?? "7d"}`);
      return {
        range: g.range,
        lastReading: g.updatedAt,
        totals: g.totals,
        insights: g.insights,
        accounts: g.accounts.map(({ series: _series, ...rest }) => rest),
      };
    }),
  );

  server.registerTool(
    "comment_task",
    { description: "Add a comment to a task.", inputSchema: { id: taskRef, body: z.string().min(1) } },
    tool(async ({ id, body }: { id: string; body: string }) => api("POST", `/tasks/${await taskId(id)}/comments`, { body })),
  );

  server.registerTool(
    "attach_file",
    {
      description: "Attach a file (video, image, audio, document, up to 200 MB) to a task. Give path (a file on the machine running this server), url, or small base64 data. For a big file on another machine use prepare_task_upload instead.",
      inputSchema: { id: taskRef, path: z.string().optional(), url: z.string().url().optional(), data: z.string().optional().describe("Base64, only for a few MB."), filename: z.string().optional() },
    },
    tool(async ({ id, ...src }: { id: string; path?: string; url?: string; data?: string; filename?: string }) => {
      const { blob, name } = await fileFrom(src);
      const form = new FormData();
      form.set("file", blob, name);
      return upload(`/tasks/${await taskId(id)}/attachments`, form);
    }),
  );

  server.registerTool(
    "prepare_task_upload",
    {
      description: "Get a one-time booq address (30 minutes, one file) and a curl command that attaches a file to a task. Run the curl command in a shell on the machine that holds the file: it goes straight to booq, with no link or hosting step.",
      inputSchema: { id: taskRef },
    },
    tool(async ({ id }: { id: string }) => {
      const t = await api<{ url: string; expiresInMinutes: number; curl: string }>("POST", "/uploads/ticket", { taskId: await taskId(id) });
      return { ...t, next: "Replace /path/to/video.mp4 in the curl command with the real file path and run it in a shell. The response lists the task's attachments." };
    }),
  );

  server.registerTool(
    "review_task_video",
    {
      description: "Have booq's AI watch a video attached to a task and say what is weak: hook, pacing, visuals, text, audio, call to action, format. Returns score, verdict, issues with time and exact fix, and a revisionBrief. The result is also posted as a comment on the task.",
      inputSchema: { id: taskRef, file: z.string().describe("The attachment's file name, as in get_task.") },
    },
    tool(async ({ id, file }: { id: string; file: string }) => {
      const tid = await taskId(id);
      const t = await api<{ attachmentList: { assetId: string; name: string }[] }>("GET", `/tasks/${tid}`);
      const hit = t.attachmentList.find((a) => a.name.toLowerCase() === file.toLowerCase());
      if (!hit) throw new BooqError(404, `That task has no attachment named ${file}. Names: ${t.attachmentList.map((a) => a.name).join(", ") || "none"}.`);
      return api("POST", `/tasks/${tid}/attachments/${hit.assetId}/review?wait=1`, {});
    }),
  );

  if (!GENERATE) for (const t of generated) t.remove();

  return server;
}
