export type Env = {
  port: number;
  appOrigin: string;
  apiOrigin: string;
  production: boolean;
  databaseUrl: string | undefined;
  pgliteDir: string;
  sessionSecret: string | undefined;
  googleClientId: string | undefined;
  googleClientSecret: string | undefined;
  allowedEmails: string[];
  anthropicKey: string | undefined;
  elevenLabsKey: string | undefined;
};

const opt = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined);

export function env(): Env {
  const e = process.env;
  return {
    port: Number(e.PORT ?? 3400),
    appOrigin: opt(e.APP_ORIGIN) ?? "http://localhost:3500",
    apiOrigin: opt(e.API_ORIGIN) ?? "http://localhost:3400",
    production: e.NODE_ENV === "production",
    databaseUrl: opt(e.DATABASE_URL),
    pgliteDir: opt(e.BOOQ_PGLITE_DIR) ?? ".booq-db",
    sessionSecret: opt(e.SESSION_SECRET),
    googleClientId: opt(e.GOOGLE_CLIENT_ID),
    googleClientSecret: opt(e.GOOGLE_CLIENT_SECRET),
    allowedEmails: (e.ALLOWED_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
    anthropicKey: opt(e.ANTHROPIC_API_KEY),
    elevenLabsKey: opt(e.ELEVENLABS_API_KEY),
  };
}
