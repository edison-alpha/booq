import { writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { oneShotFull, workspaceSkills } from "../lib/hermes.ts";
import type { AnyElysia } from "elysia";
import { z } from "zod";
import type { AgentIdea, AgentMessage, AgentState, AgentTask, Platform } from "@booq/api-types";
import { PLATFORMS } from "@booq/api-types";
import { AppError, invalid, notFound } from "../lib/errors.ts";
import { env } from "../lib/env.ts";
import { assertBudget, recordCall } from "../lib/ai/budget.ts";
import { claude, claudeReady, notConfigured, type Block, type Msg, type ToolDef } from "../lib/ai/claude.ts";
import { agentModels, isClaudeModel } from "../lib/ai/models.ts";
import { iso, newId, parse } from "../lib/http.ts";
import { saveFile, sizeLabel } from "../lib/storage.ts";
import { createIdea } from "./shorts.ts";
import { generateOn } from "../lib/features.ts";
import { guarded, json, q, workspaceOf } from "./kit.ts";
import { PM_TOOLS, projectSnapshot, runPmTool } from "./projects.ts";

type Row = { id: string; data: AgentMessage; at: Date };

async function state(workspaceId: string): Promise<AgentState> {
  const msgs = await q<Row>("select id, data, at from agent_messages where workspace_id = $1 order by at, id", [workspaceId]);
  const tasks = await q("select * from agent_tasks where workspace_id = $1 order by created_at", [workspaceId]);
  return {
    messages: msgs.map((m) => ({ ...m.data, id: m.id, at: iso(m.at) })),
    tasks: tasks.map((t): AgentTask => ({ id: t.id as string, title: t.title as string, detail: t.detail as string, platform: t.platform as Platform, done: t.done as boolean })),
  };
}

const store = (workspaceId: string, userId: string, role: "user" | "agent", m: Omit<AgentMessage, "id" | "at">) =>
  q("insert into agent_messages (id, workspace_id, user_id, role, data) values ($1,$2,$3,$4,$5::jsonb)", [newId(), workspaceId, userId, role, json({ ...m, role })]);

const TOOLS: ToolDef[] = [
  { name: "list_shorts", description: "List the shorts in the pipeline with their stage and series.", input_schema: { type: "object", properties: { stage: { type: "string" } } } },
  { name: "list_jobs", description: "List recent jobs with status and any error.", input_schema: { type: "object", properties: { status: { type: "string" } } } },
  { name: "get_short", description: "Read one short in detail by its id such as S-101: stage, notes, script beats, storyboard status and references.", input_schema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] } },
  { name: "calendar", description: "List posts scheduled in the next 14 days.", input_schema: { type: "object", properties: {} } },
  { name: "analytics", description: "Summarize accounts: followers, 30-day views and engagement.", input_schema: { type: "object", properties: {} } },
  {
    name: "propose_ideas",
    description: "Offer new short ideas to the user. They choose which to add to the pipeline.",
    input_schema: {
      type: "object",
      properties: {
        ideas: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              series: { type: "string" },
              notes: { type: "string", description: "The agreed concept: hook, angle, audience, key beats, and what the reference pictures show." },
              use_attached_images: { type: "boolean", description: "True when the pictures the user attached in this chat are references for this idea." },
            },
            required: ["title", "notes"],
          },
        },
      },
      required: ["ideas"],
    },
  },
  {
    name: "propose_task",
    description: "Propose an action that needs the user's approval before anything happens.",
    input_schema: { type: "object", properties: { title: { type: "string" }, detail: { type: "string" }, platform: { type: "string" } }, required: ["title"] },
  },
];

/** Project tools always; the video tools only while generation is on. Approval-gated actions are always there. */
const toolList = (): ToolDef[] => (generateOn() ? [...TOOLS, ...(PM_TOOLS as unknown as ToolDef[])] : [...(PM_TOOLS as unknown as ToolDef[]), TOOLS.find((t) => t.name === "propose_task")!]);

/** Runs one tool and returns what the model should read back, plus a line for the UI. */
type Out = { ideas: AgentIdea[]; links: AgentMessage["links"]; attach: string[] };

async function shortDetail(workspaceId: string, id: string): Promise<string> {
  const [s] = await q<{ id: string; display_id: string; title: string; series: string | null; stage: string; length_sec: number; notes: string }>(
    "select id, display_id, title, series, stage, length_sec, notes from shorts where workspace_id = $1 and deleted_at is null and (display_id = $2 or id = $2)",
    [workspaceId, id],
  );
  if (!s) return "No short with that id in this workspace.";
  const [script] = await q<{ beats: { kind: string; text: string }[]; version: number }>("select beats, version from scripts where short_id = $1 order by version desc limit 1", [s.id]);
  const [board] = await q<{ status: string; version: number; panels: unknown[] }>("select status, version, panels from storyboards where short_id = $1", [s.id]);
  const refs = await q<{ title: string; kind: string; note: string }>("select title, kind, note from short_references where short_id = $1", [s.id]);
  return json({
    id: s.display_id, title: s.title, series: s.series, stage: s.stage, lengthSec: s.length_sec, notes: s.notes,
    script: script ? { version: script.version, beats: script.beats.map((b) => `${b.kind}: ${b.text}`) } : "No script yet.",
    storyboard: board ? { version: board.version, status: board.status, panels: board.panels.length } : "No storyboard yet.",
    references: refs.map((r) => `${r.kind}: ${r.title}${r.note ? ` (${r.note})` : ""}`),
  });
}

async function runTool(workspaceId: string, name: string, input: Record<string, any>, out: Out, who: { id: string; name: string }) {
  const pm = await runPmTool(workspaceId, who, name, input);
  if (pm) {
    if (name !== "list_projects") out.links.push({ label: "Open projects", href: "/projects" });
    return pm;
  }
  if (name === "list_shorts") {
    const rows = await q("select display_id, title, series, stage from shorts where workspace_id = $1 and deleted_at is null and ($2::text is null or stage = $2) order by updated_at desc limit 40", [workspaceId, input.stage ?? null]);
    return { text: json(rows), detail: `${rows.length} shorts` };
  }
  if (name === "list_jobs") {
    const rows = await q("select display_id, type, status, error_code, error_detail from jobs where workspace_id = $1 and ($2::text is null or status = $2) order by updated_at desc limit 30", [workspaceId, input.status ?? null]);
    out.links.push({ label: "Open jobs", href: "/jobs" });
    return { text: json(rows), detail: `${rows.length} jobs` };
  }
  if (name === "get_short") {
    const text = await shortDetail(workspaceId, String(input.id ?? ""));
    return { text, detail: String(input.id ?? "") };
  }
  if (name === "calendar") {
    const rows = await q("select platform, title, scheduled_at, status from posts where workspace_id = $1 and scheduled_at between now() and now() + interval '14 days' order by scheduled_at", [workspaceId]);
    out.links.push({ label: "Open calendar", href: "/calendar" });
    return { text: json(rows), detail: `${rows.length} posts in 14 days` };
  }
  if (name === "analytics") {
    const rows = await q("select platform, handle, followers, views_30d, engagement from accounts where workspace_id = $1", [workspaceId]);
    out.links.push({ label: "Open analytics", href: "/analytics" });
    return { text: json(rows), detail: `${rows.length} accounts` };
  }
  if (name === "propose_ideas") {
    const ideas = z.array(z.object({ title: z.string().min(1), series: z.string().optional(), notes: z.string().optional(), use_attached_images: z.boolean().optional() })).safeParse(input.ideas);
    if (!ideas.success) return { text: "Invalid ideas.", detail: "invalid" };
    out.ideas.push(...ideas.data.map((i) => ({ title: i.title, series: i.series ?? "", added: false, notes: i.notes?.slice(0, 2000), ...(i.use_attached_images && out.attach.length ? { assetIds: out.attach } : {}) })));
    return { text: "Ideas shown to the user.", detail: `${ideas.data.length} ideas` };
  }
  if (name === "propose_task") {
    const platform = (PLATFORMS as readonly string[]).includes(input.platform) ? input.platform : "TikTok";
    await q("insert into agent_tasks (id, workspace_id, title, detail, platform) values ($1,$2,$3,$4,$5)", [newId(), workspaceId, String(input.title ?? "").slice(0, 200), String(input.detail ?? "").slice(0, 500), platform]);
    return { text: "Task waiting for the user's approval.", detail: "needs approval" };
  }
  return { text: "Unknown tool.", detail: "unknown" };
}

async function hermesChat(workspaceId: string, system: string, history: Msg[]): Promise<string> {
  const { hermesUrl, hermesKey, hermesModel } = env();
  await assertBudget(workspaceId);
  const res = await fetch(`${hermesUrl!.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(hermesKey ? { authorization: `Bearer ${hermesKey}` } : {}) },
    body: JSON.stringify({ model: hermesModel, messages: [{ role: "system", content: system }, ...history.map((m) => ({ role: m.role, content: typeof m.content === "string" ? m.content : "" }))] }),
    signal: AbortSignal.timeout(120_000),
  }).catch(() => {
    throw new AppError(502, "provider.unreachable", "Could not reach the Hermes agent.");
  });
  if (!res.ok) throw new AppError(502, "provider.failed", `The Hermes agent rejected the request (${res.status}).`);
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
  await recordCall(workspaceId, "agent.hermes", { provider: "hermes", model: hermesModel, tokensIn: body.usage?.prompt_tokens ?? 0, tokensOut: body.usage?.completion_tokens ?? 0 });
  const text = body.choices?.[0]?.message?.content?.trim() ?? "";
  // Hermes reports a failing provider as a normal reply, so catch it instead of showing it as an answer.
  if (/^HTTP \d{3}\b/.test(text)) throw new AppError(502, "provider.failed", `Hermes could not use its AI provider (${text.slice(0, 80)}). Check the account under Integrations, Hermes.`);
  return text;
}

/** Hermes cannot call booq tools, so it reads a compact snapshot of the real data instead. */
async function snapshot(ws: string): Promise<string> {
  if (!generateOn()) return projectSnapshot(ws);
  const stages = await q<{ stage: string; n: number }>("select stage, count(*)::int as n from shorts where workspace_id = $1 group by stage", [ws]);
  const jobs = await q<{ status: string; n: number }>("select status, count(*)::int as n from jobs where workspace_id = $1 group by status", [ws]);
  const failed = await q<{ display_id: string; type: string; error: string | null }>("select display_id, type, error_detail as error from jobs where workspace_id = $1 and status = 'failed' order by created_at desc limit 5", [ws]);
  const posts = await q<{ platform: string; title: string; scheduled_at: string }>("select platform, title, scheduled_at from posts where workspace_id = $1 and status = 'scheduled' order by scheduled_at limit 8", [ws]);
  const recent = await q<{ display_id: string; title: string; stage: string; series: string | null }>("select display_id, title, stage, series from shorts where workspace_id = $1 and deleted_at is null order by updated_at desc limit 25", [ws]);
  return [
    await projectSnapshot(ws),
    recent.length ? `Shorts (newest first): ${recent.map((s) => `${s.display_id} "${s.title}" [${s.stage}${s.series ? `, ${s.series}` : ""}]`).join("; ")}` : "No shorts yet.",
    `Shorts by stage: ${stages.map((s) => `${s.stage} ${s.n}`).join(", ") || "none"}`,
    `Jobs by status: ${jobs.map((s) => `${s.status} ${s.n}`).join(", ") || "none"}`,
    failed.length ? `Failed jobs: ${failed.map((f) => `${f.display_id} ${f.type}: ${f.error ?? "no reason"}`).join("; ")}` : "No failed jobs.",
    posts.length ? `Next posts: ${posts.map((p) => `${p.platform} "${p.title}" at ${new Date(p.scheduled_at).toISOString()}`).join("; ")}` : "No posts scheduled.",
  ].join("\n");
}

export function agentRoutes(app: AnyElysia) {
  app.get("/agent/models", guarded(() => agentModels()));
  app.get("/agent", guarded((_c, a) => state(a.workspaceId)));

  app.post(
    "/agent/messages",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ text: z.string().trim().min(1, "Empty message."), provider: z.enum(["claude", "hermes"]).optional(), model: z.string().optional(), images: z.array(z.object({ mime: z.enum(["image/png", "image/jpeg", "image/webp", "image/gif"]), data: z.string().min(20).max(7_000_000) })).max(4).optional() }), body);
        const images = v.images ?? [];
        const useClaude = v.provider ? v.provider === "claude" : claudeReady();
        if (useClaude && !claudeReady()) throw notConfigured("Claude", "Save the API key under Integrations, Claude.");
        if (!useClaude && !env().hermesUrl) throw notConfigured("The Hermes agent", "Connect Hermes under Integrations.");
        if (v.model && useClaude && !isClaudeModel(v.model)) throw invalid("Unknown Claude model.");
        const ws = await workspaceOf(a.workspaceId);
        const before = await state(a.workspaceId);
        const attachments: string[] = [];
        for (const [i, img] of images.entries()) {
          const file = await saveFile(Buffer.from(img.data, "base64"), img.mime === "image/png" ? "png" : img.mime === "image/webp" ? "webp" : img.mime === "image/gif" ? "gif" : "jpg");
          const assetId = newId();
          await q(
            "insert into assets (id, workspace_id, name, kind, size_label, meta, duration, folder, storage_key, mime, size_bytes, created_by) values ($1,$2,$3,'Image',$4,'Attached in the Agent chat',null,'Agent chat',$5,$6,$7,$8)",
            [assetId, a.workspaceId, `Chat picture ${i + 1}.${file.key.split(".").pop()}`, sizeLabel(file.size), file.key, img.mime, file.size, a.user.id],
          );
          attachments.push(assetId);
        }
        await store(a.workspaceId, a.user.id, "user", { role: "user", text: v.text, attachments, tools: [], ideas: [], links: [] });
        const system = [
          generateOn() ? `You are the planning assistant inside booq, an internal short-video CRM (TikTok, Reels, YouTube Shorts). Workspace: ${ws.name}.` : `You are the assistant inside booq, a project management tool for a video team. Workspace: ${ws.name}.`,
          ws.brand_voice ? `Brand voice: ${ws.brand_voice}` : "",
          generateOn() ? "Your job: help the team turn rough thoughts into a concrete short-video concept, and check the pipeline, jobs, calendar and analytics of this workspace." : "Your job: help the team run their projects. You can read projects, tasks, comments and attachments, create and update tasks, comment, and have booq review an attached video. Tasks you create or change are saved immediately, so only do it when the user asked or agreed, and tell them exactly what you did (task id, status, assignee, due date). To review a video, find it with get_task and use review_attachment, then turn the issues into concrete next steps or tasks.",
          "Rules you always follow:",
          "1. Ground every claim in the workspace data (tools or snapshot) or in what the user said in this chat. If the data does not show it, say you do not know. Never invent numbers, titles, dates, trends, results or what a picture contains.",
          "2. Stay on task. If the request has nothing to do with short-video work in this workspace, say so in one sentence and offer what you can do.",
          "3. Understand before you propose. If the request is vague, ask one or two specific questions first. Before you finalise, restate the concept in a few lines (hook, angle, audience, length) and let the user confirm or change it.",
          generateOn() ? "4. Only after the user has agreed on a concept, offer it as an idea so they can add it to the pipeline. Put the whole agreed concept in the notes: hook, angle, audience, key beats, and what the reference pictures really show. Mark the attached pictures as references when the user sent pictures for it." : "",
          "5. Anything that posts, replies or spends money goes through propose_task so the user approves it first. You never do those yourself.",
          "6. Answer briefly and concretely in the user's language. No filler, no repeating the question.",
        ].filter(Boolean).join("\n");
        const history: Msg[] = before.messages.slice(-20).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.text }));
        history.push({ role: "user", content: images.length ? [...images.map((i) => ({ type: "image" as const, source: { type: "base64" as const, media_type: i.mime, data: i.data } })), { type: "text" as const, text: v.text }] : v.text });

        const started = Date.now();
        const tools: AgentMessage["tools"] = [];
        const recentPics = before.messages.flatMap((m) => m.attachments ?? []).slice(-4);
        const out: Out = { ideas: [], links: [], attach: [...new Set([...attachments, ...recentPics])].slice(0, 4) };
        let text: string;
        if (useClaude) {
          const msgs: Msg[] = [...history];
          text = "";
          for (let turn = 0; turn < 6; turn++) {
            const r = await claude({ workspaceId: a.workspaceId, purpose: "agent" }, { system, messages: msgs, tools: toolList(), maxTokens: 1500, model: v.model });
            text = r.text;
            const calls = r.blocks.filter((b): b is Extract<Block, { type: "tool_use" }> => b.type === "tool_use");
            if (!calls.length) break;
            msgs.push({ role: "assistant", content: r.blocks });
            const results: Block[] = [];
            for (const c of calls) {
              const res = await runTool(a.workspaceId, c.name, c.input, out, a.user);
              tools.push({ name: c.name, detail: res.detail });
              results.push({ type: "tool_result", tool_use_id: c.id, content: res.text });
            }
            msgs.push({ role: "user", content: results });
          }
        } else {
          const protocol = generateOn()
            ? "To offer an agreed concept as an idea, end your reply with one block exactly like <booq_idea>{\"title\":\"...\",\"series\":\"\",\"notes\":\"...\",\"use_attached_images\":true}</booq_idea> (valid JSON, one block per idea, only after the user agreed). Do not mention this block to the user."
            : [
                "You cannot call tools directly in this mode, but you can use two kinds of blocks. Never mention the blocks to the user.",
                "To look something up first, reply with ONLY one or more blocks like <booq_read>{\"tool\":\"get_task\",\"input\":{\"id\":\"T-12\"}}</booq_read>. Allowed tools: list_projects, list_tasks (input: project, status, assignee, q), get_task (input: id). get_task returns comments, attachments and the latest AI video review. You will get the results and then answer.",
                "To change data, end your final answer with blocks like <booq_action>{\"tool\":\"create_task\",\"input\":{\"project\":\"P-1\",\"title\":\"...\",\"description\":\"...\",\"priority\":\"high\",\"assignee\":\"me\",\"due_date\":\"2026-12-20\"}}</booq_action>. Allowed: create_task, update_task (id plus fields), comment_task (id, body), review_attachment (id, file: the attachment file name). Only do it when the user asked for it or agreed, one block per change, valid JSON. After it runs the user sees the result, so say in your answer what you did.",
                "When analysing a task or video, read it with get_task first, then give concrete findings and next steps, and offer to create tasks from them.",
              ].join("\n");
          const base = `${system}\n\n${protocol}\n\nCurrent data in this workspace (read-only snapshot):\n${await snapshot(a.workspaceId)}`;
          const cli = v.model?.match(/^cli:([\w-]+)\|(.*)$/);
          const ask = async (extra: string): Promise<string> => {
            const withData = base + extra;
            if (cli) {
              await assertBudget(a.workspaceId);
              const files: string[] = [];
              try {
                for (const i of images) {
                  const f = join(tmpdir(), `booq-chat-${newId()}.${i.mime.split("/")[1]}`);
                  await writeFile(f, Buffer.from(i.data, "base64"));
                  files.push(f);
                }
                const asText = (m: Msg) => (typeof m.content === "string" ? m.content : m.content.map((b) => (b.type === "text" ? b.text : "")).join(" "));
                const note = files.length ? `\n\nThe user attached ${files.length === 1 ? "an image" : "images"} saved at: ${files.join(", ")}. Look at ${files.length === 1 ? "it" : "them"} with the vision tool before you answer.` : "";
                const r = await oneShotFull(cli[1]!, cli[2]!, [withData, ...history.map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${asText(m)}`)].join("\n\n") + note, { tools: files.length ? "tts,vision" : "tts", skills: await workspaceSkills(a.workspaceId) });
                await recordCall(a.workspaceId, "agent", { provider: "hermes", model: `${cli[1]}${cli[2] ? `/${cli[2]}` : ""}`, tokensIn: r.tokensIn, tokensOut: r.tokensOut, costUsd: r.costUsd });
                return r.text;
              } finally {
                await Promise.all(files.map((f) => rm(f, { force: true })));
              }
            }
            if (images.length) throw invalid("Pick a Claude model or a signed-in Hermes provider to send images.");
            return hermesChat(a.workspaceId, withData, history);
          };
          const blocks = (raw: string, tag: string) =>
            [...raw.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].flatMap((m) => {
              try {
                const j = z.object({ tool: z.string(), input: z.record(z.string(), z.any()).default({}) }).parse(JSON.parse(m[1]!));
                return [j];
              } catch {
                return [];
              }
            });
          text = await ask("");
          if (!generateOn()) {
            const READ = ["list_projects", "list_tasks", "get_task"];
            let extra = "";
            for (let round = 0; round < 3; round++) {
              const reads = blocks(text, "booq_read").filter((r) => READ.includes(r.tool)).slice(0, 4);
              if (!reads.length) break;
              for (const r of reads) {
                const res = await runPmTool(a.workspaceId, a.user, r.tool, r.input);
                tools.push({ name: r.tool, detail: res?.detail ?? "unknown" });
                extra += `\n\nResult of ${r.tool} ${JSON.stringify(r.input)}:\n${res?.text ?? "Unknown tool."}`;
              }
              text = await ask(`\n\nYour lookups so far:${extra}\n\nNow answer the user. You may ask for more lookups only if you really need them.`);
            }
            const WRITE = ["create_task", "update_task", "comment_task", "review_attachment"];
            const done: string[] = [];
            for (const w of blocks(text, "booq_action").filter((x) => WRITE.includes(x.tool)).slice(0, 6)) {
              try {
                const res = await runPmTool(a.workspaceId, a.user, w.tool, w.input);
                tools.push({ name: w.tool, detail: res?.detail ?? "unknown" });
                if (res) done.push(res.detail);
              } catch (e) {
                done.push(`${w.tool} failed: ${e instanceof Error ? e.message : "error"}`);
              }
            }
            text = text.replace(/<booq_(?:action|read)>[\s\S]*?<\/booq_(?:action|read)>/g, "").trim();
            if (done.length) text = `${text}\n\nDone in booq: ${done.join("; ")}.`.trim();
          }
        }
        text = text.replace(/<booq_idea>([\s\S]*?)<\/booq_idea>/g, (_m, raw: string) => {
          try {
            const i = z.object({ title: z.string().min(1), series: z.string().optional(), notes: z.string().optional(), use_attached_images: z.boolean().optional() }).parse(JSON.parse(raw));
            out.ideas.push({ title: i.title, series: i.series ?? "", added: false, notes: i.notes?.slice(0, 2000), ...(i.use_attached_images && out.attach.length ? { assetIds: out.attach } : {}) });
          } catch {
            /* a malformed block is dropped instead of shown */
          }
          return "";
        }).trim();
        await store(a.workspaceId, a.user.id, "agent", {
          role: "agent",
          text: text || "I could not produce an answer. Try asking in a different way.",
          tools,
          ideas: out.ideas,
          links: out.links,
          thoughtSec: Math.round(((Date.now() - started) / 1000) * 10) / 10,
        });
        return state(a.workspaceId);
      },
      "Editor",
      "talk to the agent",
    ),
  );

  app.post(
    "/agent/ideas",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ messageId: z.string(), index: z.union([z.number().int().min(0), z.literal("all")]) }), body);
        const [row] = await q<Row>("select id, data, at from agent_messages where id = $1 and workspace_id = $2", [v.messageId, a.workspaceId]);
        if (!row) throw notFound("Message");
        const data = row.data;
        for (const [i, idea] of data.ideas.entries()) {
          if (idea.added || (v.index !== "all" && v.index !== i)) continue;
          await createIdea(a.workspaceId, a.user.id, { title: idea.title, series: idea.series || null, notes: idea.notes, assetIds: idea.assetIds });
          idea.added = true;
        }
        await q("update agent_messages set data = $2::jsonb where id = $1", [row.id, json(data)]);
        return state(a.workspaceId);
      },
      "Editor",
      "add ideas",
    ),
  );

  app.post(
    "/agent/tasks/:id",
    guarded(
      async ({ params, body }, a) => {
        const v = parse(z.object({ decision: z.enum(["approve", "dismiss"]) }), body);
        const [t] = await q("select * from agent_tasks where id = $1 and workspace_id = $2", [params.id, a.workspaceId]);
        if (!t) throw notFound("Task");
        await q("update agent_tasks set done = true where id = $1", [t.id]);
        // Approving records the decision. The agent does not act on its own, so carrying it out stays with the person.
        await store(a.workspaceId, a.user.id, "agent", {
          role: "agent",
          text: v.decision === "approve" ? `Approved: ${t.title}. Open the related page to carry it out.` : `Declined: ${t.title}.`,
          tools: [{ name: "Task", detail: String(t.id) }],
          ideas: [],
          links: [],
        });
        return state(a.workspaceId);
      },
      "Editor",
      "decide agent tasks",
    ),
  );

  app.delete("/agent", guarded(async (_c, a) => {
    await q("delete from agent_messages where workspace_id = $1", [a.workspaceId]);
    return state(a.workspaceId);
  }));
}
