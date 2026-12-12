import { db } from "../db/client.ts";
import { env } from "../env.ts";
import { conflict } from "../errors.ts";
import { newId } from "../http.ts";

export type Usage =
  | { provider: "anthropic"; model: string; tokensIn: number; tokensOut: number }
  | { provider: "elevenlabs"; model: string; chars: number }
  | { provider: "elevenlabs-sfx"; model: string; calls: number }
  | { provider: "hermes" | "free-tts"; model: string; tokensIn?: number; tokensOut?: number; chars?: number; costUsd?: number };

/** Cost in USD from units and the prices set in the environment. Unset prices give 0, never a guess. */
export function costOf(u: Usage): number {
  const e = env();
  switch (u.provider) {
    case "anthropic":
      return (u.tokensIn * e.priceClaudeInPerM + u.tokensOut * e.priceClaudeOutPerM) / 1_000_000;
    case "elevenlabs":
      return (u.chars / 1000) * e.priceElevenPer1kChars;
    case "elevenlabs-sfx":
      return u.calls * e.priceSfxPerCall;
    default:
      return u.provider === "hermes" ? (u.costUsd ?? 0) : 0;
  }
}

export async function recordCall(workspaceId: string, purpose: string, usage: Usage, jobId?: string | null) {
  const { provider, model, ...units } = usage;
  const cost = costOf(usage);
  const d = await db();
  await d.query(
    "insert into ai_calls (id, workspace_id, job_id, provider, model, purpose, units, cost_usd) values ($1,$2,$3,$4,$5,$6,$7,$8)",
    [newId(), workspaceId, jobId ?? null, provider, model, purpose, JSON.stringify(units), cost],
  );
  if (jobId && cost > 0) await d.query("update jobs set cost_usd = cost_usd + $2 where id = $1", [jobId, cost]);
  return cost;
}

/** Refuses a paid call once the workspace spent its daily or monthly limit. */
export async function assertBudget(workspaceId: string) {
  const d = await db();
  const [w] = await d.query<{ daily: number; monthly: number }>(
    "select daily_budget_usd as daily, monthly_budget_usd as monthly from workspaces where id = $1",
    [workspaceId],
  );
  if (!w) return;
  const [s] = await d.query<{ day: number; month: number }>(
    `select coalesce(sum(cost_usd) filter (where created_at >= date_trunc('day', now())), 0)::float as day,
            coalesce(sum(cost_usd) filter (where created_at >= date_trunc('month', now())), 0)::float as month
       from ai_calls where workspace_id = $1`,
    [workspaceId],
  );
  if (s.day >= w.daily)
    throw conflict("budget.daily_exceeded", `Daily limit of $${w.daily.toFixed(2)} reached. Raise it in Settings or wait until tomorrow.`);
  if (s.month >= w.monthly)
    throw conflict("budget.monthly_exceeded", `Monthly limit of $${w.monthly.toFixed(2)} reached. Raise it in Settings.`);
}

export async function spentThisMonth(workspaceId: string): Promise<number> {
  const [r] = await (await db()).query<{ n: number }>(
    "select coalesce(sum(cost_usd), 0)::float as n from ai_calls where workspace_id = $1 and created_at >= date_trunc('month', now())",
    [workspaceId],
  );
  return r?.n ?? 0;
}
