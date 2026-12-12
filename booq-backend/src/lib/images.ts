import { AppError } from "./errors.ts";
import { assertBudget, recordCall } from "./ai/budget.ts";
import { db } from "./db/client.ts";
import { brandDocText } from "./brand-docs.ts";
import { endpointConfig, hermesImage, workspaceSkillText, workspaceSkills } from "./hermes.ts";

/** Makes one image with an OpenAI-compatible service and returns its bytes. */
export async function generateImage(ep: { baseUrl: string; apiKey: string }, model: string, prompt: string): Promise<Uint8Array> {
  const res = await fetch(`${ep.baseUrl}/images/generations`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(ep.apiKey ? { authorization: `Bearer ${ep.apiKey}` } : {}) },
    body: JSON.stringify({ model, prompt, n: 1, size: "1024x1536" }),
    signal: AbortSignal.timeout(180_000),
  }).catch(() => {
    throw new AppError(502, "render.provider_failed", "Could not reach the image service.");
  });
  const text = await res.text();
  if (!res.ok) throw new AppError(502, "render.provider_failed", `The image service said ${res.status}: ${text.slice(0, 200)}. Check the model name.`);
  let item: { b64_json?: string; url?: string } | undefined;
  try {
    item = (JSON.parse(text) as { data?: { b64_json?: string; url?: string }[] }).data?.[0];
  } catch {
    throw new AppError(502, "render.provider_failed", "The image service sent a reply that could not be read.");
  }
  if (item?.b64_json) return Uint8Array.from(Buffer.from(item.b64_json, "base64"));
  if (item?.url) {
    const img = await fetch(item.url, { signal: AbortSignal.timeout(120_000) });
    if (img.ok) return new Uint8Array(await img.arrayBuffer());
  }
  throw new AppError(502, "render.provider_failed", "The image service finished without an image.");
}

export const imagePrompt = (visual: string) => `${visual}. Vertical 9:16 composition, no text or captions.`;

/** A model id starting with "hermes:" uses that signed-in Hermes provider's image tool; any other id goes to the saved custom endpoint. */
let running = 0;
const waiting: (() => void)[] = [];
/** Each Hermes picture is a separate process on a small server, so only a few run at once and the rest wait their turn. */
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= 3) await new Promise<void>((r) => waiting.push(r));
  running++;
  try {
    return await fn();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

export async function makeImage(model: string, basePrompt: string, ctx?: { workspaceId: string; jobId?: string | null }): Promise<Uint8Array> {
  const [w] = ctx ? await (await db()).query<{ visual_style: string }>("select visual_style from workspaces where id = $1", [ctx.workspaceId]) : [];
  const brand = ctx ? await brandDocText(ctx.workspaceId, 1800, ["brand_assets", "brand_kit"]) : "";
  const styled = w?.visual_style?.trim() ? `${basePrompt} Visual style to follow: ${w.visual_style.trim()}` : basePrompt;
  const prompt = brand ? `${styled} Brand guidelines to follow (colours, characters, logo rules):\n${brand}` : styled;
  if (model.startsWith("hermes:")) {
    await assertBudget(ctx?.workspaceId ?? "");
    const skills = ctx ? await workspaceSkills(ctx.workspaceId) : [];
    const r = await slot(() => hermesImage(model.slice(7), prompt, skills));
    if (ctx) await recordCall(ctx.workspaceId, "image", { provider: "hermes", model, costUsd: r.costUsd }, ctx.jobId);
    return r.bytes;
  }
  const ep = await endpointConfig();
  if (!ep) throw new AppError(409, "render.no_endpoint", "This image model needs the custom endpoint saved under Integrations, Hermes. Save one there, or pick the ChatGPT (Codex) image model.");
  const skillText = ctx ? await workspaceSkillText(ctx.workspaceId) : "";
  return generateImage(ep, model, skillText ? `${prompt}\nFollow these style rules:\n${skillText}` : prompt);
}
