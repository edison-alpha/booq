import type { AnyElysia } from "elysia";
import { z } from "zod";
import type { AgentIdea, AgentMessage, AgentState, AgentTask, Platform } from "@booq/api-types";
import { PLATFORMS } from "@booq/api-types";
import { AppError, notFound } from "../lib/errors.ts";
import { env } from "../lib/env.ts";
import { assertBudget, recordCall } from "../lib/ai/budget.ts";
import { claude, claudeReady, notConfigured, type Block, type Msg, type ToolDef } from "../lib/ai/claude.ts";
import { iso, newId, parse } from "../lib/http.ts";
import { createIdea } from "./shorts.ts";
import { guarded, json, q, workspaceOf } from "./kit.ts";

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
  { name: "calendar", description: "List posts scheduled in the next 14 days.", input_schema: { type: "object", properties: {} } },
  { name: "analytics", description: "Summarize accounts: followers, 30-day views and engagement.", input_schema: { type: "object", properties: {} } },
  {
    name: "propose_ideas",
    description: "Offer new short ideas to the user. They choose which to add to the pipeline.",
    input_schema: {
      type: "object",
      properties: { ideas: { type: "array", items: { type: "object", properties: { title: { type: "string" }, series: { type: "string" } }, required: ["title"] } } },
      required: ["ideas"],
    },
  },
  {
    name: "propose_task",
    description: "Propose an action that needs the user's approval before anything happens.",
    input_schema: { type: "object", properties: { title: { type: "string" }, detail: { type: "string" }, platform: { type: "string" } }, required: ["title"] },
  },
];

/** Runs one tool and returns what the model should read back, plus a line for the UI. */
async function runTool(workspaceId: string, name: string, input: Record<string, any>, out: { ideas: AgentIdea[]; links: AgentMessage["links"] }) {
  if (name === "list_shorts") {
    const rows = await q("select display_id, title, series, stage from shorts where workspace_id = $1 and deleted_at is null and ($2::text is null or stage = $2) order by updated_at desc limit 40", [workspaceId, input.stage ?? null]);
    return { text: json(rows), detail: `${rows.length} shorts` };
  }
  if (name === "list_jobs") {
    const rows = await q("select display_id, type, status, error_code, error_detail from jobs where workspace_id = $1 and ($2::text is null or status = $2) order by updated_at desc limit 30", [workspaceId, input.status ?? null]);
    out.links.push({ label: "Open jobs", href: "/jobs" });
    return { text: json(rows), detail: `${rows.length} jobs` };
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
    const ideas = z.array(z.object({ title: z.string().min(1), series: z.string().optional() })).safeParse(input.ideas);
    if (!ideas.success) return { text: "Invalid ideas.", detail: "invalid" };
    out.ideas.push(...ideas.data.map((i) => ({ title: i.title, series: i.series ?? "", added: false })));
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
  return body.choices?.[0]?.message?.content?.trim() ?? "";
}

export function agentRoutes(app: AnyElysia) {
  app.get("/agent", guarded((_c, a) => state(a.workspaceId)));

  app.post(
    "/agent/messages",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ text: z.string().trim().min(1, "Empty message.") }), body);
        if (!claudeReady() && !env().hermesUrl) throw notConfigured("The agent", "Set ANTHROPIC_API_KEY, or HERMES_URL for a Hermes agent, in the backend .env.");
        const ws = await workspaceOf(a.workspaceId);
        const before = await state(a.workspaceId);
        await store(a.workspaceId, a.user.id, "user", { role: "user", text: v.text, tools: [], ideas: [], links: [] });
        const system = [
          `You are the assistant inside booq, a short-video CRM. Workspace: ${ws.name}.`,
          ws.brand_voice ? `Brand voice: ${ws.brand_voice}` : "",
          "Use the tools to read real data before you answer. Never invent numbers. Anything that posts, replies or spends money must go through propose_task so the user approves it first.",
          "Answer briefly in the user's language.",
        ].filter(Boolean).join("\n");
        const history: Msg[] = before.messages.slice(-12).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.text }));
        history.push({ role: "user", content: v.text });

        const started = Date.now();
        const tools: AgentMessage["tools"] = [];
        const out = { ideas: [] as AgentIdea[], links: [] as AgentMessage["links"] };
        let text: string;
        if (claudeReady()) {
          const msgs: Msg[] = [...history];
          text = "";
          for (let turn = 0; turn < 6; turn++) {
            const r = await claude({ workspaceId: a.workspaceId, purpose: "agent" }, { system, messages: msgs, tools: TOOLS, maxTokens: 1500 });
            text = r.text;
            const calls = r.blocks.filter((b): b is Extract<Block, { type: "tool_use" }> => b.type === "tool_use");
            if (!calls.length) break;
            msgs.push({ role: "assistant", content: r.blocks });
            const results: Block[] = [];
            for (const c of calls) {
              const res = await runTool(a.workspaceId, c.name, c.input, out);
              tools.push({ name: c.name, detail: res.detail });
              results.push({ type: "tool_result", tool_use_id: c.id, content: res.text });
            }
            msgs.push({ role: "user", content: results });
          }
        } else {
          text = await hermesChat(a.workspaceId, system, history);
        }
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
          await createIdea(a.workspaceId, a.user.id, { title: idea.title, series: idea.series || null });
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
