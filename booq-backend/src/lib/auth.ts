import { createHash, randomBytes } from "node:crypto";
import { SignJWT, createRemoteJWKSet, jwtVerify } from "jose";
import type { Me, Role } from "@booq/api-types";
import { db } from "./db/client.ts";
import { env } from "./env.ts";
import { AppError, forbidden, unauthorized } from "./errors.ts";
import { newId } from "./http.ts";
import { log } from "./log.ts";
import { LINK_PREFIX, finishLink } from "./google.ts";

export const SESSION_COOKIE = "booq_session";
const STATE_COOKIE = "booq_oauth";
const SESSION_DAYS = 7;

export type Auth = {
  user: Me;
  workspaceId: string;
  role: Role;
  via: "session" | "api_key";
};

export function secret() {
  const s = env().sessionSecret;
  if (s) return new TextEncoder().encode(s);
  if (env().production) throw new Error("SESSION_SECRET must be set in production.");
  return new TextEncoder().encode("booq-dev-session-secret-change-me");
}

export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
const b64url = (b: Buffer) => b.toString("base64url");

/* ---------- cookies ---------- */

export function readCookie(request: Request, name: string): string | undefined {
  const raw = request.headers.get("cookie");
  if (!raw) return undefined;
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

function cookie(name: string, value: string, maxAgeSec: number) {
  const { production, cookieSameSite } = env();
  const secure = production || cookieSameSite === "None" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=${cookieSameSite}; Max-Age=${maxAgeSec}${secure}`;
}

export const clearedSession = () => cookie(SESSION_COOKIE, "", 0);

const sessionToken = (userId: string) =>
  new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());

export async function sessionCookie(userId: string) {
  return cookie(SESSION_COOKIE, await sessionToken(userId), SESSION_DAYS * 86400);
}

/** Browsers on localhost treat the API as a third party and may drop its cookie, so local dev also gets the token in the URL fragment. */
const isLocal = (origin: string) => /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(origin);

/* ---------- who is calling ---------- */

type MemberRow = { workspace_id: string; role: Role };

async function profile(userId: string): Promise<Me | undefined> {
  const [u] = await (await db()).query<{ id: string; email: string; name: string; avatar_url: string | null }>(
    "select id, email, name, avatar_url from users where id = $1",
    [userId],
  );
  return u && { id: u.id, email: u.email, name: u.name, avatarUrl: u.avatar_url };
}

async function sessionAuth(request: Request): Promise<Auth | null> {
  const bearer = request.headers.get("authorization");
  const token = bearer?.startsWith("Bearer ") && !bearer.startsWith("Bearer booq_") ? bearer.slice(7) : readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  let sub: string | undefined;
  try {
    sub = (await jwtVerify(token, secret())).payload.sub;
  } catch {
    return null;
  }
  if (!sub) return null;
  const user = await profile(sub);
  if (!user) return null;
  const d = await db();
  const wanted = request.headers.get("x-workspace");
  const rows = await d.query<MemberRow>(
    "select workspace_id, role from members where user_id = $1 order by created_at",
    [sub],
  );
  const m = rows.find((r) => r.workspace_id === wanted) ?? rows[0];
  if (!m) return null;
  void d.query("update members set last_active_at = now() where user_id = $1 and workspace_id = $2", [sub, m.workspace_id]);
  return { user, workspaceId: m.workspace_id, role: m.role, via: "session" };
}

async function apiKeyAuth(request: Request): Promise<Auth | null> {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer booq_")) return null;
  const d = await db();
  const [k] = await d.query<{ id: string; workspace_id: string }>(
    "select id, workspace_id from api_keys where hash = $1",
    [sha256(header.slice(7))],
  );
  if (!k) return null;
  const [owner] = await d.query<{ user_id: string }>(
    "select user_id from members where workspace_id = $1 and role = 'Owner' and user_id is not null limit 1",
    [k.workspace_id],
  );
  const user = owner && (await profile(owner.user_id));
  if (!user) return null;
  void d.query("update api_keys set last_used_at = now() where id = $1", [k.id]);
  return { user, workspaceId: k.workspace_id, role: "Editor", via: "api_key" };
}

const cache = new WeakMap<Request, Promise<Auth | null>>();

export function authenticate(request: Request): Promise<Auth | null> {
  let p = cache.get(request);
  if (!p) {
    p = sessionAuth(request).then((a) => a ?? apiKeyAuth(request));
    cache.set(request, p);
  }
  return p;
}

export async function requireAuth(request: Request): Promise<Auth> {
  const a = await authenticate(request);
  if (!a) throw unauthorized();
  return a;
}

const RANK: Record<Role, number> = { Reviewer: 0, Editor: 1, Admin: 2, Owner: 3 };

export function requireRole(auth: Auth, min: Role, action: string) {
  if (RANK[auth.role] < RANK[min]) throw forbidden(`The ${auth.role} role cannot ${action}.`);
}

/* ---------- Google sign-in ---------- */

const GOOGLE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

const redirectUri = () => `${env().apiOrigin}/api/auth/google/callback`;

function redirect(location: string, cookies: string[] = []) {
  const h = new Headers({ location });
  for (const c of cookies) h.append("set-cookie", c);
  return new Response(null, { status: 302, headers: h });
}

const fail = (reason: string, origin = env().appOrigin) => redirect(`${origin}/signin?error=${encodeURIComponent(reason)}`);

export function googleStart(request?: Request): Response {
  const { googleClientId } = env();
  // The page that started sign-in decides where to come back to, but only if it is one of ours.
  const asked = request ? new URL(request.url).searchParams.get("app") : null;
  const back = asked && env().appOrigins.includes(asked.replace(/\/$/, "")) ? asked.replace(/\/$/, "") : env().appOrigin;
  if (!googleClientId || !env().googleClientSecret)
    return fail("Google sign-in is not set up on the server (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET).", back);
  const state = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(48));
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: googleClientId,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return redirect(url.toString(), [cookie(STATE_COOKIE, `${state}|${verifier}|${back}`, 600)]);
}

/** Returns from linking YouTube or Calendar. The signed state says who started it and where to send them back. */
async function linkCallback(url: URL, signed: string): Promise<Response> {
  let back = env().appOrigin;
  let kind = "youtube";
  try {
    const part = signed.split(".")[1];
    const claims = part ? (JSON.parse(Buffer.from(part, "base64url").toString()) as { back?: string; k?: string }) : {};
    if (claims.back && env().appOrigins.includes(claims.back)) back = claims.back;
    if (claims.k) kind = claims.k;
  } catch {
    /* an unreadable state falls back to the default origin below */
  }
  const home = kind === "calendar" ? "/integrations/googlecalendar" : "/accounts";
  if (url.searchParams.get("error")) {
    const why = url.searchParams.get("error") === "access_denied" ? "Google access was canceled, or this Google account is not on the app's list of test users." : `Google refused the connection (${url.searchParams.get("error")}).`;
    return redirect(`${back}${home}?error=${encodeURIComponent(why)}`);
  }
  try {
    const to = await finishLink(url.searchParams.get("code") ?? "", signed);
    return redirect(to);
  } catch (e) {
    const msg = e instanceof AppError ? e.message : "Could not connect Google. Try again.";
    if (!(e instanceof AppError)) log("auth.link_failed", { error: (e as Error).message }, "error");
    return redirect(`${back}${home}?error=${encodeURIComponent(msg)}`);
  }
}

type GoogleClaims = { sub: string; email: string; email_verified?: boolean; name?: string; picture?: string };

export async function googleCallback(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const rawState = url.searchParams.get("state") ?? "";
  if (rawState.startsWith(LINK_PREFIX)) return linkCallback(url, rawState.slice(LINK_PREFIX.length));
  const saved = readCookie(request, STATE_COOKIE)?.split("|");
  const back = saved?.[2] && env().appOrigins.includes(saved[2]) ? saved[2] : env().appOrigin;
  const clear = cookie(STATE_COOKIE, "", 0);
  if (url.searchParams.get("error")) return fail("Sign-in was canceled.", back);
  if (!saved || saved[0] !== url.searchParams.get("state") || !url.searchParams.get("code"))
    return fail("Sign-in session expired. Try again.", back);
  const { googleClientId, googleClientSecret } = env();
  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: url.searchParams.get("code")!,
        client_id: googleClientId!,
        client_secret: googleClientSecret!,
        redirect_uri: redirectUri(),
        grant_type: "authorization_code",
        code_verifier: saved[1] ?? "",
      }),
    });
    if (!res.ok) throw new Error(`token exchange ${res.status}`);
    const { id_token } = (await res.json()) as { id_token: string };
    const { payload } = await jwtVerify(id_token, GOOGLE_JWKS, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: googleClientId!,
    });
    const claims = payload as unknown as GoogleClaims;
    if (!claims.email || claims.email_verified === false) return fail("The Google email is not verified.", back);
    const user = await signIn(claims);
    const to = isLocal(back) ? `${back}/auth/complete#t=${await sessionToken(user)}` : back;
    return redirect(to, [await sessionCookie(user), clear]);
  } catch (e) {
    if (e instanceof AppError) return redirect(`${back}/signin?error=${encodeURIComponent(e.message)}`, [clear]);
    log("auth.google_failed", { error: (e as Error).message }, "error");
    return redirect(`${back}/signin?error=${encodeURIComponent("Sign-in failed. Try again.")}`, [clear]);
  }
}

/**
 * Who may sign in: an address in ALLOWED_EMAILS, anyone invited as a member, or, on an empty database with no
 * allow-list, the first person (who becomes the owner). Everyone else is refused.
 */
async function signIn(c: GoogleClaims): Promise<string> {
  const email = c.email.toLowerCase();
  const d = await db();
  return d.tx(async (t) => {
    const [existing] = await t.query<{ id: string }>("select id from users where google_sub = $1", [c.sub]);
    const [{ n }] = await t.query<{ n: number }>("select count(*)::int as n from users");
    const [invited] = await t.query<{ id: string }>("select id from members where email = $1 and user_id is null limit 1", [email]);
    const allow = env().allowedEmails;
    const open = n === 0 && allow.length === 0;
    const listed = allow.includes(email) || !!invited;
    if (!existing && !open && !listed && !env().openSignup)
      throw forbidden("This account has not been invited to booq.");
    const userId = existing?.id ?? newId();
    if (existing)
      await t.query("update users set name = $2, avatar_url = $3, email = $4, last_seen_at = now() where id = $1", [userId, c.name ?? email, c.picture ?? null, email]);
    else
      await t.query("insert into users (id, email, name, avatar_url, google_sub, last_seen_at) values ($1,$2,$3,$4,$5, now())", [userId, email, c.name ?? email, c.picture ?? null, c.sub]);
    await t.query("update members set user_id = $1, name = $2 where email = $3 and user_id is null", [userId, c.name ?? email, email]);
    const [member] = await t.query<{ id: string }>("select id from members where user_id = $1 limit 1", [userId]);
    const [first] = await t.query<{ id: string }>("select id from workspaces order by created_at limit 1");
    if (!member && first) {
      await t.query("insert into members (id, workspace_id, user_id, email, name, role, two_factor) values ($1,$2,$3,$4,$5,$6,'off')", [newId(), first.id, userId, email, c.name ?? email, listed ? "Editor" : "Reviewer"]);
    } else if (!member) {
      const ws = newId();
      await t.query("insert into workspaces (id, name, owner_id) values ($1, $2, $3)", [ws, "My studio", userId]);
      await t.query("insert into members (id, workspace_id, user_id, email, name, role, two_factor) values ($1,$2,$3,$4,$5,'Owner','off')", [newId(), ws, userId, email, c.name ?? email]);
    }
    return userId;
  });
}
