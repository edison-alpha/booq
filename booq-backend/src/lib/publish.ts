import { createHmac, timingSafeEqual } from "node:crypto";
import { join, resolve } from "node:path";
import { PLATFORMS } from "@booq/api-types";
import { env } from "./env.ts";
import { AppError } from "./errors.ts";
import { newId } from "./http.ts";
import { db } from "./db/client.ts";
import { mimeOf } from "./storage.ts";
import { tokenName, uploadToYouTube } from "./google.ts";

const sign = (key: string, exp: number) =>
  createHmac("sha256", process.env.SESSION_SECRET || "booq-dev-session-secret-change-me").update(`${key}.${exp}`).digest("hex").slice(0, 32);

/** A link that serves one file without a login for a short while, so a publishing service can fetch the video. */
export function publicFileUrl(key: string, ttlSec = 3600): string {
  // Rounded to 30 minutes so the same file keeps the same link between requests. That lets browsers and the image cache reuse it.
  const exp = Math.ceil(Date.now() / 1000 / 1800) * 1800 + ttlSec;
  return `${env().apiOrigin}/api/public/files/${key}?e=${exp}&s=${sign(key, exp)}`;
}

export function validSignature(key: string, e: string | null, s: string | null): boolean {
  const exp = Number(e);
  if (!exp || !s || exp < Date.now() / 1000) return false;
  const want = Buffer.from(sign(key, exp));
  const got = Buffer.from(s);
  return want.length === got.length && timingSafeEqual(want, got);
}

/* ---------- Ayrshare: TikTok, Instagram, Facebook, Threads, X ---------- */

const AYR = "https://api.ayrshare.com/api";
const AYR_NAMES: Record<string, (typeof PLATFORMS)[number]> = { tiktok: "TikTok", instagram: "Instagram", facebook: "Facebook", threads: "Threads", twitter: "X", youtube: "YouTube" };
const AYR_IDS = Object.fromEntries(Object.entries(AYR_NAMES).map(([k, v]) => [v, k]));

async function ayr<T>(path: string, init: RequestInit = {}): Promise<T> {
  const key = env().ayrshareKey;
  if (!key) throw new AppError(503, "provider.not_configured", "The social publishing key is not saved yet. Add it under Integrations.");
  const res = await fetch(`${AYR}${path}`, { ...init, headers: { authorization: `Bearer ${key}`, "content-type": "application/json", ...init.headers } });
  const j = (await res.json().catch(() => ({}))) as T & { message?: string; code?: number };
  if (!res.ok) throw new AppError(502, "ayrshare.error", `Publishing service said: ${(j as { message?: string }).message ?? res.status}`);
  return j;
}

type AyrUser = { activeSocialAccounts?: string[]; displayNames?: { platform: string; displayName?: string; username?: string; followersCount?: number }[] };

/** Reads which social accounts are linked in the publishing service and mirrors them into accounts. */
export async function syncSocialAccounts(workspaceId: string): Promise<number> {
  const u = await ayr<AyrUser>("/user");
  const d = await db();
  const seen: string[] = [];
  for (const id of u.activeSocialAccounts ?? []) {
    const platform = AYR_NAMES[id];
    if (!platform || platform === "YouTube") continue; // YouTube connects through Google directly
    const info = u.displayNames?.find((x) => x.platform === id);
    const handle = info?.username ? `@${info.username.replace(/^@/, "")}` : (info?.displayName ?? platform);
    seen.push(platform);
    const [ex] = await d.query<{ id: string }>("select id from accounts where workspace_id = $1 and platform = $2 and credential_ref = 'ayrshare'", [workspaceId, platform]);
    if (ex) await d.query("update accounts set handle = $2, status = 'Connected', followers = $3, last_sync_at = now() where id = $1", [ex.id, handle, info?.followersCount ?? 0]);
    else await d.query("insert into accounts (id, workspace_id, platform, handle, followers, credential_ref) values ($1,$2,$3,$4,$5,'ayrshare') on conflict do nothing", [newId(), workspaceId, platform, handle, info?.followersCount ?? 0]);
  }
  await d.query("update accounts set status = 'Expired' where workspace_id = $1 and credential_ref = 'ayrshare' and not (platform = any($2::text[]))", [workspaceId, seen]);
  return seen.length;
}

async function ayrshareSend(p: { platform: string; text: string; videoUrl: string; title: string | null }): Promise<string> {
  const id = AYR_IDS[p.platform];
  const body: Record<string, unknown> = { post: p.text, platforms: [id], mediaUrls: [p.videoUrl], isVideo: true };
  if (id === "tiktok") body.tikTokOptions = { title: (p.title ?? p.text).slice(0, 90) };
  const r = await ayr<{ status?: string; id?: string; posts?: { id?: string; status?: string; errors?: { message?: string }[] }[]; errors?: { message?: string }[] }>("/post", { method: "POST", body: JSON.stringify(body) });
  const first = r.posts?.[0];
  const err = r.errors?.[0]?.message ?? first?.errors?.[0]?.message;
  if (r.status === "error" || first?.status === "error" || err) throw new AppError(502, "ayrshare.post", `${p.platform} refused the post: ${err ?? "unknown reason"}`);
  return first?.id ?? r.id ?? "";
}

/* ---------- Deciding how a due post goes out ---------- */

export type DuePost = { id: string; workspace_id: string; short_id: string | null; account_id: string | null; platform: string; title: string; caption: string; youtube_title: string | null; label_ai: boolean };

async function finalVideo(shortId: string | null): Promise<{ key: string; mime: string } | null> {
  if (!shortId) return null;
  const [a] = await (await db()).query<{ storage_key: string; mime: string | null }>(
    "select a.storage_key, a.mime from assets a join asset_usages u on u.asset_id = a.id where u.short_id = $1 and u.role = 'final' and a.storage_key is not null order by a.created_at desc limit 1",
    [shortId],
  );
  return a ? { key: a.storage_key, mime: a.mime ?? mimeOf(a.storage_key.split(".").pop() ?? "mp4") } : null;
}

/** Sends one post. Returns the id the platform gave it, or throws with a reason a person can act on. */
export async function publishPost(p: DuePost): Promise<string> {
  const video = await finalVideo(p.short_id);
  if (!video) throw new AppError(409, "post.no_video", "No final video is attached to this short. Upload one in Assets and attach it to the short.");
  const [acc] = p.account_id ? await (await db()).query<{ credential_ref: string | null; status: string }>("select credential_ref, status from accounts where id = $1", [p.account_id]) : [];
  if (!acc) throw new AppError(409, "post.no_account", "The account for this post was removed.");
  if (acc.status === "Expired") throw new AppError(401, "account.expired", `Sign-in for ${p.platform} has expired. Reconnect it in Accounts.`);

  if (acc.credential_ref === "google" && p.platform === "YouTube") {
    const bytes = new Uint8Array(await Bun.file(join(resolve(process.cwd(), env().storageDir), video.key)).arrayBuffer());
    const title = (p.youtube_title ?? p.title).trim();
    return uploadToYouTube(p.account_id!, { bytes, mime: video.mime }, { title, description: `${p.caption}\n\n#Shorts`.trim(), aiLabel: p.label_ai });
  }
  if (acc.credential_ref === "ayrshare") return ayrshareSend({ platform: p.platform, text: p.caption || p.title, videoUrl: publicFileUrl(video.key, 3 * 3600), title: p.youtube_title });
  throw new AppError(409, "post.no_publisher", `${p.platform} is not connected for publishing. Reconnect the account.`);
}

export { tokenName };
