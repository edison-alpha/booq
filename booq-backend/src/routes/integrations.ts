import type { AnyElysia } from "elysia";
import { z } from "zod";
import type { Integration } from "@booq/api-types";
import { env } from "../lib/env.ts";
import { invalid } from "../lib/errors.ts";
import { hermesStatus } from "../lib/hermes.ts";
import { noContent, parse } from "../lib/http.ts";
import { clearSecret, setSecret, type SecretName } from "../lib/secrets.ts";
import { guarded } from "./kit.ts";

type Cat = Omit<Integration, "enabled" | "note">;

const CATALOG: Cat[] = [
  { id: "claude", name: "Claude", group: "AI models", description: "Script, captions, storyboard and agent", connect: "api_key" },
  { id: "hermes", name: "Hermes agent", group: "AI models", description: "Agent chat through the accounts you connect to Hermes", connect: "hermes" },
  { id: "gemini", name: "Gemini", group: "AI models", description: "Connect several Google AI accounts to Hermes", connect: "hermes" },
  { id: "elevenlabs", name: "ElevenLabs", group: "AI models", description: "Voice-over with per-word timestamps and sound effects", connect: "api_key" },
  { id: "freetts", name: "Free voice", group: "AI models", description: "Voice-over from your own open-source TTS server", connect: "service_url" },
  { id: "openai", name: "OpenAI", group: "AI models", description: "Drafts and titles", connect: "none" },
  { id: "googledrive", name: "Google Drive", group: "Storage and workflow", description: "Pull raw footage", connect: "none" },
  { id: "notion", name: "Notion", group: "Storage and workflow", description: "Content calendar sync", connect: "none" },
  { id: "slack", name: "Slack", group: "Storage and workflow", description: "Approvals through a channel", connect: "none" },
  { id: "zapier", name: "Zapier", group: "Storage and workflow", description: "Trigger 6,000 apps", connect: "none" },
  { id: "canva", name: "Canva", group: "Storage and workflow", description: "Thumbnails and covers", connect: "none" },
  { id: "mcp", name: "MCP server", group: "Storage and workflow", description: "Bring your own tools", connect: "none" },
  { id: "googlecalendar", name: "Google Calendar", group: "Storage and workflow", description: "Two-way calendar sync", connect: "none" },
];

/** Where each credential field lives. */
const FIELDS: Record<string, { key?: SecretName; url?: SecretName; urlKey?: SecretName }> = {
  claude: { key: "anthropic_api_key" },
  elevenlabs: { key: "elevenlabs_api_key" },
  freetts: { url: "free_tts_url", urlKey: "free_tts_key" },
};

/** What the server can say about each connection, so the page never claims one that does not exist. */
async function liveState(id: string): Promise<{ enabled: boolean; note: string } | null> {
  const e = env();
  if (id === "claude") return e.anthropicKey ? { enabled: true, note: `Key saved, model ${e.claudeModel}` } : { enabled: false, note: "No API key yet" };
  if (id === "elevenlabs") return e.elevenLabsKey ? { enabled: true, note: "Key saved" } : { enabled: false, note: "No API key yet" };
  if (id === "freetts") return e.freeTtsUrl ? { enabled: true, note: e.freeTtsUrl } : { enabled: false, note: "No server URL yet" };
  if (id === "hermes" || id === "gemini") {
    const s = await hermesStatus().catch(() => null);
    if (!s) return { enabled: false, note: "Hermes is not reachable" };
    if (id === "hermes") return { enabled: s.gateway === "online", note: s.gateway === "online" ? `Using ${s.provider ?? "its default provider"}${s.model ? `, ${s.model}` : ""}` : "The Hermes gateway is offline" };
    const n = s.providers.find((p) => p.id === "gemini")?.accounts.length ?? 0;
    return { enabled: n > 0, note: n ? `${n} account${n > 1 ? "s" : ""}` : "No accounts yet" };
  }
  return null;
}

async function integrationsOf(): Promise<Integration[]> {
  return Promise.all(CATALOG.map(async (c) => ({ ...c, ...((await liveState(c.id)) ?? { enabled: false, note: c.connect === "none" ? "Coming soon" : "" }) })));
}

export function integrationsRoutes(app: AnyElysia) {
  app.get("/integrations", guarded(async () => ({ data: await integrationsOf(), nextCursor: null })));

  app.get(
    "/integrations/:id",
    guarded(async ({ params }) => {
      const i = (await integrationsOf()).find((x) => x.id === params.id);
      if (!i) throw invalid("Integration not found.");
      return i;
    }),
  );

  app.put(
    "/integrations/:id/credentials",
    guarded(
      async ({ params, body }) => {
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
        return (await integrationsOf()).find((x) => x.id === params.id)!;
      },
      "Admin",
      "change integrations",
    ),
  );

  app.delete(
    "/integrations/:id/credentials",
    guarded(
      async ({ params }) => {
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

