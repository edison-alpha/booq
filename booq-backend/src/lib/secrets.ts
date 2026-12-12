import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { Db } from "./db/client.ts";
import { db } from "./db/client.ts";
import { log } from "./log.ts";

/** Provider credentials that can be entered from the app. They are encrypted at rest with a key derived from SESSION_SECRET. */
export const SECRET_NAMES = ["anthropic_api_key", "elevenlabs_api_key", "free_tts_url", "free_tts_key", "ayrshare_api_key", "fal_api_key"] as const;
export type SecretName = (typeof SECRET_NAMES)[number];

let cache: Partial<Record<SecretName, string>> = {};

/** Values saved from the app. env() lets them win over the .env file. */
export const savedSecrets = () => cache;

const key = () => createHash("sha256").update(process.env.SESSION_SECRET || "booq-dev-session-secret-change-me").digest();

function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}

function open(sealed: string): string {
  const raw = Buffer.from(sealed, "base64");
  const d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
}

export async function loadSecrets(d: Db) {
  const rows = await d.query<{ name: SecretName; value_enc: string }>("select name, value_enc from provider_secrets");
  const next: Partial<Record<SecretName, string>> = {};
  for (const r of rows) {
    try {
      if ((SECRET_NAMES as readonly string[]).includes(r.name)) next[r.name] = open(r.value_enc);
    } catch {
      log("secrets.unreadable", { name: r.name }, "warn");
    }
  }
  cache = next;
}

export async function setSecret(name: SecretName, value: string) {
  const d = await db();
  await d.query(
    "insert into provider_secrets (name, value_enc) values ($1,$2) on conflict (name) do update set value_enc = excluded.value_enc, updated_at = now()",
    [name, seal(value)],
  );
  cache = { ...cache, [name]: value };
}

export async function clearSecret(name: SecretName) {
  await (await db()).query("delete from provider_secrets where name = $1", [name]);
  const { [name]: _gone, ...rest } = cache;
  cache = rest;
}

/* Credentials tied to one account or workspace (refresh tokens). The name is free-form, so they are not cached with the provider keys. */
export async function setRaw(name: string, value: string) {
  await (await db()).query(
    "insert into provider_secrets (name, value_enc) values ($1,$2) on conflict (name) do update set value_enc = excluded.value_enc, updated_at = now()",
    [name, seal(value)],
  );
}

export async function getRaw(name: string): Promise<string | null> {
  const [r] = await (await db()).query<{ value_enc: string }>("select value_enc from provider_secrets where name = $1", [name]);
  if (!r) return null;
  try {
    return open(r.value_enc);
  } catch {
    return null;
  }
}

export async function delRaw(...names: string[]) {
  await (await db()).query("delete from provider_secrets where name = any($1::text[])", [names]);
}
