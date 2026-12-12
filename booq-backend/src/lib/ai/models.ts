import type { AgentModel, AgentModels } from "@booq/api-types";
import { env } from "../env.ts";
import { endpointModels, hermesStatus } from "../hermes.ts";

let cached: { at: number; list: AgentModel[] } | null = null;

/** The models this Anthropic key can really call, straight from the Messages API. */
async function claudeModels(): Promise<AgentModel[]> {
  const key = env().anthropicKey;
  if (!key) return [];
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.list;
  const res = await fetch("https://api.anthropic.com/v1/models?limit=100", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" }, signal: AbortSignal.timeout(8000) }).catch(() => null);
  const body = res?.ok ? ((await res.json()) as { data?: { id: string; display_name?: string }[] }) : null;
  const list: AgentModel[] = (body?.data ?? []).map((m) => ({ provider: "claude", id: m.id, label: m.display_name ?? m.id }));
  if (!list.length) list.push({ provider: "claude", id: env().claudeModel, label: env().claudeModel });
  cached = { at: Date.now(), list };
  return list;
}

export async function agentModels(): Promise<AgentModels> {
  const claude = await claudeModels();
  const h = await hermesStatus().catch(() => null);
  const hermes: AgentModel[] = h?.gateway === "online" ? [{ provider: "hermes", id: "hermes", label: `Hermes: ${h.provider ?? "default"}${h.model ? ` · ${h.model}` : ""}` }] : [];
  // Every signed-in Hermes provider can be chosen for a single request, with the models it is known to serve.
  const KNOWN: Record<string, string[]> = {
    anthropic: ["claude-sonnet-5-5", "claude-opus-5-5", "claude-haiku-5-5"],
    "muse-code": ["muse-spark-1.3"],
    "openai-codex": ["gpt-6-sol", "gpt-6-luna", "gpt-5.6-sol", "gpt-5.6-terra", "gpt-5.6-luna"],
    gemini: ["gemini-2.5-flash", "gemini-2.5-pro"],
  };
  for (const p of h?.providers ?? []) {
    const signedIn = p.accounts.length > 0 && !p.accounts.every((a) => a.problem);
    if (p.kind === "endpoint") {
      const ep = h?.provider === "custom" ? await endpointModels() : null;
      for (const id of ep?.ids.slice(0, 60) ?? []) hermes.push({ provider: "hermes", id: `cli:custom|${id}`, label: `${p.name} · ${id}` });
      continue;
    }
    if (!signedIn) continue;
    const ids = [...new Set([...(h?.provider === p.id && h.model ? [h.model] : []), ...(KNOWN[p.id] ?? [])])];
    if (!ids.length) hermes.push({ provider: "hermes", id: `cli:${p.id}|`, label: `${p.name} · default model` });
    for (const id of ids) hermes.push({ provider: "hermes", id: `cli:${p.id}|${id}`, label: `${p.name} · ${id}` });
  }
  const note = !claude.length && !hermes.length ? "No AI is connected yet. Add a Claude API key or sign in to a Hermes provider in Integrations." : null;
  return { models: [...claude, ...hermes], note };
}

export const isClaudeModel = (id: string) => /^claude-[\w.-]+$/.test(id);
