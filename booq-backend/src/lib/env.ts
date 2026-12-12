import { savedSecrets } from "./secrets.ts";
export type Env = {
  port: number;
  /** First entry of APP_ORIGIN, where people land after sign-in by default. */
  appOrigin: string;
  /** Every front end that may call the API. APP_ORIGIN accepts a comma-separated list. */
  appOrigins: string[];
  apiOrigin: string;
  production: boolean;
  /** `none` lets a front end on another site (for example localhost) use the session cookie. It needs HTTPS. */
  cookieSameSite: "Lax" | "None";
  databaseUrl: string | undefined;
  pgliteDir: string;
  sessionSecret: string | undefined;
  googleClientId: string | undefined;
  googleClientSecret: string | undefined;
  allowedEmails: string[];
  openSignup: boolean;
  anthropicKey: string | undefined;
  claudeModel: string;
  elevenLabsKey: string | undefined;
  /** OpenAI-compatible endpoint of a Hermes Agent gateway, for example http://127.0.0.1:8642/v1. */
  hermesUrl: string | undefined;
  hermesKey: string | undefined;
  hermesModel: string;
  hermesBin: string;
  hermesHome: string | undefined;
  hermesRestartFile: string | undefined;
  storageDir: string;
  workerEnabled: boolean;
  ayrshareKey: string | undefined;
  falKey: string | undefined;
  /** Folder of the Remotion project (booq-render/remotion after npm install). Unset means the Remotion engine is off. */
  remotionDir: string | undefined;
  /** Folders put in front of PATH when a render program starts, for example the Node install Remotion needs. */
  renderPath: string | undefined;
  /** Path of the Blender program. Unset means the Blender engine is off. */
  blenderBin: string | undefined;
  falModelKling: string;
  falModelVeo: string;
  falModelSeedance: string;
  /** Base URL of a self-hosted OpenAI-compatible TTS server, for the free voices. */
  freeTtsUrl: string | undefined;
  freeTtsKey: string | undefined;
  freeTtsVoiceId: string;
  freeTtsVoiceEn: string;
  /** USD per million tokens. Zero until set, so cost shows as unknown instead of invented. */
  priceClaudeInPerM: number;
  priceClaudeOutPerM: number;
  priceElevenPer1kChars: number;
  priceSfxPerCall: number;
};

const opt = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined);

export function env(): Env {
  const e = process.env;
  const saved = savedSecrets();
  const appOrigins = (e.APP_ORIGIN ?? "").split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean);
  if (!appOrigins.length) appOrigins.push("http://localhost:3500");
  return {
    port: Number(e.PORT ?? 3400),
    appOrigin: appOrigins[0]!,
    appOrigins,
    apiOrigin: opt(e.API_ORIGIN) ?? "http://localhost:3400",
    production: e.NODE_ENV === "production",
    cookieSameSite: e.COOKIE_SAMESITE?.toLowerCase() === "none" ? "None" : "Lax",
    databaseUrl: opt(e.DATABASE_URL),
    pgliteDir: opt(e.BOOQ_PGLITE_DIR) ?? ".booq-db",
    sessionSecret: opt(e.SESSION_SECRET),
    googleClientId: opt(e.GOOGLE_CLIENT_ID),
    googleClientSecret: opt(e.GOOGLE_CLIENT_SECRET),
    openSignup: e.OPEN_SIGNUP === "1",
    allowedEmails: (e.ALLOWED_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
    anthropicKey: saved.anthropic_api_key ?? opt(e.ANTHROPIC_API_KEY),
    claudeModel: opt(e.CLAUDE_MODEL) ?? "claude-sonnet-5-5",
    elevenLabsKey: saved.elevenlabs_api_key ?? opt(e.ELEVENLABS_API_KEY),
    hermesUrl: opt(e.HERMES_URL),
    hermesKey: opt(e.HERMES_API_KEY),
    hermesModel: opt(e.HERMES_MODEL) ?? "hermes-agent",
    hermesBin: opt(e.HERMES_BIN) ?? "hermes",
    hermesHome: opt(e.HERMES_HOME),
    hermesRestartFile: opt(e.HERMES_RESTART_FILE),
    storageDir: opt(e.BOOQ_STORAGE_DIR) ?? ".booq-files",
    workerEnabled: e.BOOQ_WORKER !== "0",
    falKey: saved.fal_api_key ?? opt(e.FAL_KEY),
    remotionDir: opt(e.REMOTION_DIR),
    renderPath: opt(e.RENDER_PATH),
    blenderBin: opt(e.BLENDER_BIN),
    falModelKling: opt(e.FAL_MODEL_KLING) ?? "fal-ai/kling-video/v2.1/master/text-to-video",
    falModelVeo: opt(e.FAL_MODEL_VEO) ?? "fal-ai/veo3",
    falModelSeedance: opt(e.FAL_MODEL_SEEDANCE) ?? "fal-ai/bytedance/seedance/v1/pro/text-to-video",
    ayrshareKey: saved.ayrshare_api_key ?? opt(e.AYRSHARE_API_KEY),
    freeTtsUrl: saved.free_tts_url ?? opt(e.FREE_TTS_URL),
    freeTtsKey: saved.free_tts_key ?? opt(e.FREE_TTS_KEY),
    freeTtsVoiceId: opt(e.FREE_TTS_VOICE_ID) ?? "default",
    freeTtsVoiceEn: opt(e.FREE_TTS_VOICE_EN) ?? "default",
    priceClaudeInPerM: Number(e.PRICE_CLAUDE_IN_PER_M ?? 0),
    priceClaudeOutPerM: Number(e.PRICE_CLAUDE_OUT_PER_M ?? 0),
    priceElevenPer1kChars: Number(e.PRICE_ELEVEN_PER_1K_CHARS ?? 0),
    priceSfxPerCall: Number(e.PRICE_SFX_PER_CALL ?? 0),
  };
}
