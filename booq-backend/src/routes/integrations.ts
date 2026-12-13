import type { AnyElysia } from "elysia";
import { z } from "zod";
import type { Integration } from "@booq/api-types";
import { env } from "../lib/env.ts";
import { invalid } from "../lib/errors.ts";
import { calendarConnected, unlinkCalendar } from "../lib/google.ts";
import { hermesStatus } from "../lib/hermes.ts";
import { q } from "./kit.ts";
import { noContent, parse } from "../lib/http.ts";
import { clearSecret, getRaw, setSecret, type SecretName } from "../lib/secrets.ts";
import { guarded } from "./kit.ts";

type Cat = Omit<Integration, "enabled" | "note">;

const CATALOG: Cat[] = [
  { id: "claude", name: "Claude", group: "AI models", description: "Script, captions, storyboard and agent", connect: "api_key" },
  { id: "hermes", name: "Hermes agent", group: "AI models", description: "Agent chat through the accounts you connect to Hermes", connect: "hermes" },
  { id: "gemini", name: "Gemini", group: "AI models", description: "Connect several Google AI accounts to Hermes", connect: "hermes" },
  { id: "fal", name: "Video engines", group: "AI models", description: "Kling, Veo and Seedance shots, rendered through one fal.ai key", connect: "api_key" },
  { id: "elevenlabs", name: "ElevenLabs", group: "AI models", description: "Voice-over with per-word timestamps and sound effects", connect: "api_key" },
  { id: "freetts", name: "Free voice", group: "AI models", description: "Voice-over from your own open-source TTS server", connect: "service_url" },
  { id: "openai", name: "OpenAI", group: "AI models", description: "Drafts and titles", connect: "none" },
  { id: "googledrive", name: "Google Drive", group: "Storage and workflow", description: "Pull raw footage", connect: "none" },
  { id: "notion", name: "Notion", group: "Storage and workflow", description: "Content calendar sync", connect: "none" },
  { id: "slack", name: "Slack", group: "Storage and workflow", description: "Approvals through a channel", connect: "none" },
  { id: "zapier", name: "Zapier", group: "Storage and workflow", description: "Trigger 6,000 apps", connect: "none" },
  { id: "canva", name: "Canva", group: "Storage and workflow", description: "Thumbnails and covers", connect: "none" },
  { id: "mcp", name: "MCP server", group: "Storage and workflow", description: "Bring your own tools", connect: "none" },
  { id: "googlecalendar", name: "Google Calendar", group: "Storage and workflow", description: "Optional copy of booq events and scheduled posts. booq reminds you either way", connect: "google" },
  { id: "youtube", name: "YouTube", group: "Social publishing", description: "Upload shorts straight to your channel", connect: "google" },
  { id: "ayrshare", name: "Social publishing hub", group: "Social publishing", description: "Post to TikTok, Instagram, Facebook, Threads and X through one key", connect: "api_key" },
];

/** Where each credential field lives. */
const FIELDS: Record<string, { key?: SecretName; url?: SecretName; urlKey?: SecretName }> = {
  claude: { key: "anthropic_api_key" },
  elevenlabs: { key: "elevenlabs_api_key" },
  ayrshare: { key: "ayrshare_api_key" },
  fal: { key: "fal_api_key" },
  freetts: { url: "free_tts_url", urlKey: "free_tts_key" },
};

/** What the server can say about each connection, so the page never claims one that does not exist. */
async function liveState(id: string, ws: string): Promise<{ enabled: boolean; note: string } | null> {
  const e = env();
  if (id === "claude") return e.anthropicKey ? { enabled: true, note: `Key saved, model ${e.claudeModel}` } : { enabled: false, note: "No API key yet" };
  if (id === "elevenlabs") return e.elevenLabsKey ? { enabled: true, note: "Key saved" } : { enabled: false, note: "No API key yet" };
  if (id === "freetts") return e.freeTtsUrl ? { enabled: true, note: e.freeTtsUrl } : { enabled: false, note: "No server URL yet" };
  if (id === "fal") return e.falKey ? { enabled: true, note: "Key saved" } : { enabled: false, note: "No API key yet" };
  if (id === "ayrshare") return e.ayrshareKey ? { enabled: true, note: "Key saved" } : { enabled: false, note: "No API key yet" };
  if (id === "googlecalendar") return (await calendarConnected(ws)) ? { enabled: true, note: `Connected to ${(await getRaw(`gcalid:${ws}`)) ?? "your primary calendar"}` } : { enabled: false, note: "Not connected" };
  if (id === "youtube") {
    const [r] = await q<{ n: number }>("select count(*)::int as n from accounts where workspace_id = $1 and platform = 'YouTube' and credential_ref = 'google' and status = 'Connected'", [ws]);
    return r.n ? { enabled: true, note: `${r.n} channel${r.n > 1 ? "s" : ""}` } : { enabled: false, note: "No channel connected" };
  }
  if (id === "hermes" || id === "gemini") {
    const s = await hermesStatus().catch(() => null);
    if (!s) return { enabled: false, note: "Hermes is not reachable" };
    if (id === "hermes") return { enabled: s.gateway === "online", note: s.gateway === "online" ? `Using ${s.provider ?? "its default provider"}${s.model ? `, ${s.model}` : ""}` : "The Hermes gateway is offline" };
    const n = s.providers.find((p) => p.id === "gemini")?.accounts.length ?? 0;
    return { enabled: n > 0, note: n ? `${n} account${n > 1 ? "s" : ""}` : "No accounts yet" };
  }
  return null;
}

async function integrationsOf(ws: string): Promise<Integration[]> {
  return Promise.all(CATALOG.map(async (c) => ({ ...c, ...((await liveState(c.id, ws)) ?? { enabled: false, note: c.connect === "none" ? "Coming soon" : "" }) })));
}

export function integrationsRoutes(app: AnyElysia) {
  app.get("/integrations", guarded(async (_c, a) => ({ data: await integrationsOf(a.workspaceId), nextCursor: null })));

  app.get(
    "/integrations/:id",
    guarded(async ({ params }, a) => {
      const i = (await integrationsOf(a.workspaceId)).find((x) => x.id === params.id);
      if (!i) throw invalid("Integration not found.");
      return i;
    }),
  );

  app.put(
    "/integrations/:id/credentials",
    guarded(
      async ({ params, body }, a) => {
        const f = FIELDS[params.id];
        if (!f) throw invalid("This integration does not take a key or URL here.");
        const v = parse(z.object({ apiKey: z.string().trim().optional(), url: z.string().trim().optional() }), body);
        if (f.key) {
          if (!v.apiKey || v.apiKey.length < 8) throw invalid("Paste the API key.");
          await setSecret(f.key, v.apiKey);
        }
        if (f.url) {
          try {
            const u = new URL(v.url ?? "");
            if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("scheme");
          } catch {
            throw invalid("Enter the full server URL, for example https://tts.example.com/v1.");
          }
          await setSecret(f.url, v.url!);
          if (v.apiKey && f.urlKey) await setSecret(f.urlKey, v.apiKey);
        }
        return (await integrationsOf(a.workspaceId)).find((x) => x.id === params.id)!;
      },
      "Admin",
      "change integrations",
    ),
  );

  app.delete(
    "/integrations/:id/credentials",
    guarded(
      async ({ params }, a) => {
        if (params.id === "googlecalendar") {
          await unlinkCalendar(a.workspaceId);
          return noContent();
        }
        if (params.id === "youtube") {
          await q("delete from accounts where workspace_id = $1 and platform = 'YouTube' and credential_ref = 'google'", [a.workspaceId]);
          return noContent();
        }
        const f = FIELDS[params.id];
        if (!f) throw invalid("This integration does not take a key or URL here.");
        for (const n of [f.key, f.url, f.urlKey]) if (n) await clearSecret(n);
        return noContent();
      },
      "Admin",
      "change integrations",
    ),
  );
}

