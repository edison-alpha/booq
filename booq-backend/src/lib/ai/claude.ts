import type { z } from "zod";
import { env } from "../env.ts";
import { AppError } from "../errors.ts";
import { assertBudget, recordCall } from "./budget.ts";

export const notConfigured = (what: string, how: string) =>
  new AppError(503, "provider.not_configured", `${what} is not set up on the server. ${how}`);

export type ToolDef = { name: string; description: string; input_schema: Record<string, unknown> };
export type Block =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; tool_use_id: string; content: string };
export type Msg = { role: "user" | "assistant"; content: string | Block[] };

export type ClaudeResult = { text: string; blocks: Block[]; stop: string };

type Ctx = { workspaceId: string; purpose: string; jobId?: string | null };

export const claudeReady = () => Boolean(env().anthropicKey);

/** One Messages API call. Cost and tokens are recorded, and the workspace budget is checked first. */
export async function claude(
  ctx: Ctx,
  opts: { system: string; messages: Msg[]; tools?: ToolDef[]; maxTokens?: number },
): Promise<ClaudeResult> {
  const { anthropicKey, claudeModel } = env();
  if (!anthropicKey) throw notConfigured("Claude", "Set ANTHROPIC_API_KEY in the backend .env.");
  await assertBudget(ctx.workspaceId);
  let res: Response;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": anthropicKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: claudeModel,
        max_tokens: opts.maxTokens ?? 2000,
        system: opts.system,
        messages: opts.messages,
        ...(opts.tools?.length ? { tools: opts.tools } : {}),
      }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch {
    throw new AppError(502, "provider.unreachable", "Could not reach Claude. Try again shortly.");
  }
  if (!res.ok) {
    const detail = ((await res.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message;
    throw new AppError(502, "provider.failed", `Claude rejected the request (${res.status}). ${detail ?? ""}`.trim());
  }
  const body = (await res.json()) as {
    content: Block[];
    stop_reason: string;
    usage?: { input_tokens?: number; output_tokens?: number };
  };
  await recordCall(
    ctx.workspaceId,
    ctx.purpose,
    { provider: "anthropic", model: claudeModel, tokensIn: body.usage?.input_tokens ?? 0, tokensOut: body.usage?.output_tokens ?? 0 },
    ctx.jobId,
  );
  const text = body.content.filter((b): b is Extract<Block, { type: "text" }> => b.type === "text").map((b) => b.text).join("\n");
  return { text, blocks: body.content, stop: body.stop_reason };
}

/** Asks for JSON only, extracts it from the reply and validates it. Bad output is an error, never a guess. */
export async function claudeJson<S extends z.ZodType>(
  ctx: Ctx,
  opts: { system: string; prompt: string; schema: S; maxTokens?: number },
): Promise<z.infer<S>> {
  const r = await claude(ctx, {
    system: `${opts.system}\nAnswer with one JSON value and nothing else. No markdown fences.`,
    messages: [{ role: "user", content: opts.prompt }],
    maxTokens: opts.maxTokens,
  });
  const start = r.text.search(/[[{]/);
  const end = Math.max(r.text.lastIndexOf("}"), r.text.lastIndexOf("]"));
  try {
    const parsed = opts.schema.safeParse(JSON.parse(r.text.slice(start, end + 1)));
    if (parsed.success) return parsed.data;
  } catch {
    /* falls through to the error below */
  }
  throw new AppError(502, "ai.bad_output", "Claude replied in a format that could not be used. Try again.");
}
