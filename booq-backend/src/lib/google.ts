import { SignJWT, jwtVerify } from "jose";
import { env } from "./env.ts";
import { AppError, invalid } from "./errors.ts";
import { newId } from "./http.ts";
import { db } from "./db/client.ts";
import { delRaw, getRaw, setRaw } from "./secrets.ts";

export type LinkKind = "youtube" | "calendar";

const SCOPES: Record<LinkKind, string[]> = {
  youtube: ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"],
  calendar: ["https://www.googleapis.com/auth/calendar.events"],
};

const secret = () => new TextEncoder().encode(process.env.SESSION_SECRET || "booq-dev-session-secret-change-me");
const redirectUri = () => `${env().apiOrigin}/api/auth/google/callback`;

/** Where each kind keeps its refresh token. */
export const tokenName = (kind: LinkKind, ref: string) => (kind === "calendar" ? `gcal:${ref}` : `acct:${ref}`);

export const LINK_PREFIX = "link.";

/** The state is signed instead of kept in a cookie, so linking works when the browser blocks the API's cookies. */
export async function linkUrl(kind: LinkKind, workspaceId: string, userId: string, back: string): Promise<string> {
  const { googleClientId } = env();
  if (!googleClientId) throw new AppError(503, "google.not_configured", "Google sign-in is not set up on the server.");
  const state = await new SignJWT({ k: kind, ws: workspaceId, u: userId, back })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("10m")
    .sign(secret());
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: googleClientId,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPES[kind].join(" "),
    access_type: "offline",
    prompt: "consent",
    state: LINK_PREFIX + state,
  }).toString();
  return url.toString();
}

async function tokens(body: Record<string, string>) {
  const { googleClientId, googleClientSecret } = env();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: googleClientId!, client_secret: googleClientSecret!, ...body }),
  });
  const j = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; error?: string; error_description?: string };
  if (!res.ok || !j.access_token) throw new AppError(502, "google.token", j.error_description ?? j.error ?? `Google answered ${res.status}.`);
  return j as { access_token: string; refresh_token?: string };
}

/** A fresh access token from the saved refresh token. */
export async function accessToken(name: string): Promise<string> {
  const refresh = await getRaw(name);
  if (!refresh) throw new AppError(409, "google.not_connected", "Google is not connected. Connect it again.");
  try {
    return (await tokens({ grant_type: "refresh_token", refresh_token: refresh })).access_token;
  } catch (e) {
    if (e instanceof AppError && /invalid_grant|revoked|expired/i.test(e.message)) {
      if (name.startsWith("acct:")) await (await db()).query("update accounts set status = 'Expired' where id = $1", [name.slice(5)]);
      throw new AppError(401, "google.expired", "Google access was revoked or expired. Reconnect it.");
    }
    throw e;
  }
}

const api = async <T>(url: string, token: string, init: RequestInit = {}): Promise<T> => {
  const res = await fetch(url, { ...init, headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init.headers } });
  const text = await res.text();
  if (!res.ok) {
    let msg = text.slice(0, 200);
    try {
      msg = (JSON.parse(text) as { error?: { message?: string } }).error?.message ?? msg;
    } catch {
      /* keep the raw text */
    }
    throw new AppError(502, "google.api", `Google said: ${msg}`);
  }
  return (text ? JSON.parse(text) : {}) as T;
};

/** Finishes a link started by `linkUrl`. Returns the page to send the person back to. */
export async function finishLink(code: string, signed: string): Promise<string> {
  const { payload } = await jwtVerify(signed, secret());
  const kind = payload.k as LinkKind;
  const ws = payload.ws as string;
  const back = payload.back as string;
  const t = await tokens({ grant_type: "authorization_code", code, redirect_uri: redirectUri() });
  if (!t.refresh_token) throw invalid("Google did not return offline access. Remove booq in your Google account's third-party access and try again.");
  const d = await db();

  if (kind === "calendar") {
    const cal = await api<{ id: string }>("https://www.googleapis.com/calendar/v3/calendars/primary", t.access_token);
    await setRaw(tokenName("calendar", ws), t.refresh_token);
    await setRaw(`gcalid:${ws}`, cal.id);
    // The first sync runs now, so posts that are already scheduled show up in the calendar right away.
    await syncCalendar(ws).catch(() => undefined);
    return `${back}/integrations/googlecalendar?connected=1`;
  }

  const ch = await api<{ items?: { snippet: { title: string; customUrl?: string }; statistics?: { subscriberCount?: string } }[] }>(
    "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
    t.access_token,
  );
  const c = ch.items?.[0];
  if (!c) throw invalid("This Google account has no YouTube channel. Create one on YouTube first, then connect again.");
  const handle = c.snippet.customUrl ?? c.snippet.title;
  const subs = Number(c.statistics?.subscriberCount ?? 0);
  const [existing] = await d.query<{ id: string }>("select id from accounts where workspace_id = $1 and platform = 'YouTube' and handle = $2", [ws, handle]);
  const id = existing?.id ?? newId();
  if (existing) await d.query("update accounts set status = 'Connected', followers = $2, last_sync_at = now(), credential_ref = 'google' where id = $1", [id, subs]);
  else await d.query("insert into accounts (id, workspace_id, platform, handle, followers, credential_ref) values ($1,$2,'YouTube',$3,$4,'google')", [id, ws, handle, subs]);
  await setRaw(tokenName("youtube", id), t.refresh_token);
  return `${back}/accounts`;
}

export const calendarConnected = async (ws: string) => !!(await getRaw(tokenName("calendar", ws)));

export async function unlinkCalendar(ws: string) {
  await delRaw(tokenName("calendar", ws), `gcalid:${ws}`);
  await (await db()).query("update posts set gcal_event_id = null, gcal_synced_at = null where workspace_id = $1", [ws]);
  await (await db()).query("update events set gcal_event_id = null, gcal_hash = null where workspace_id = $1", [ws]);
}

/* ---------- Calendar events for scheduled posts ---------- */

type PostRow = { id: string; platform: string; title: string; caption: string; scheduled_at: string; status: string; gcal_event_id: string | null; gcal_synced_at: string | null };

const eventBody = (p: PostRow) => {
  const start = new Date(p.scheduled_at);
  return {
    summary: `${p.platform}: ${p.title}`,
    description: p.caption || "Scheduled in booq.",
    start: { dateTime: start.toISOString() },
    end: { dateTime: new Date(start.getTime() + 15 * 60_000).toISOString() },
  };
};

/** Mirrors scheduled posts into the connected calendar: new ones are added, moved ones updated, finished ones dropped. */
export async function syncCalendar(ws: string): Promise<{ created: number; updated: number; removed: number }> {
  const name = tokenName("calendar", ws);
  const calId = await getRaw(`gcalid:${ws}`);
  const out = { created: 0, updated: 0, removed: 0 };
  if (!calId || !(await getRaw(name))) return out;
  const token = await accessToken(name);
  const d = await db();
  const base = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events`;

  const live = await d.query<PostRow>(
    "select id, platform, title, caption, scheduled_at, status, gcal_event_id, gcal_synced_at from posts where workspace_id = $1 and status in ('scheduled','needs_approval') and scheduled_at > now() - interval '1 day'",
    [ws],
  );
  for (const p of live) {
    if (!p.gcal_event_id) {
      const ev = await api<{ id: string }>(base, token, { method: "POST", body: JSON.stringify(eventBody(p)) });
      await d.query("update posts set gcal_event_id = $2, gcal_synced_at = scheduled_at where id = $1", [p.id, ev.id]);
      out.created++;
    } else if (!p.gcal_synced_at || new Date(p.gcal_synced_at).getTime() !== new Date(p.scheduled_at).getTime()) {
      try {
        await api(`${base}/${p.gcal_event_id}`, token, { method: "PUT", body: JSON.stringify(eventBody(p)) });
      } catch (e) {
        if (!/not found|deleted/i.test((e as Error).message)) throw e;
        const ev = await api<{ id: string }>(base, token, { method: "POST", body: JSON.stringify(eventBody(p)) });
        await d.query("update posts set gcal_event_id = $2 where id = $1", [p.id, ev.id]);
      }
      await d.query("update posts set gcal_synced_at = scheduled_at where id = $1", [p.id]);
      out.updated++;
    }
  }
  const done = await d.query<{ id: string; gcal_event_id: string }>(
    "select id, gcal_event_id from posts where workspace_id = $1 and gcal_event_id is not null and status not in ('scheduled','needs_approval')",
    [ws],
  );
  for (const p of done) {
    await api(`${base}/${p.gcal_event_id}`, token, { method: "DELETE" }).catch(() => undefined);
    await d.query("update posts set gcal_event_id = null, gcal_synced_at = null where id = $1", [p.id]);
    out.removed++;
  }
  await syncOwnEvents(ws, base, token, out);
  return out;
}

type EventRow = { id: string; title: string; detail: string; starts_at: string | Date; ends_at: string | Date; remind_min: number | null; gcal_event_id: string | null; gcal_hash: string | null };

const when = (v: string | Date) => (v instanceof Date ? v : new Date(v)).toISOString();

const ownEventBody = (e: EventRow) => ({
  summary: e.title,
  description: e.detail || "Scheduled in booq.",
  start: { dateTime: when(e.starts_at) },
  end: { dateTime: when(e.ends_at) },
  reminders: e.remind_min === null ? { useDefault: false, overrides: [] } : { useDefault: false, overrides: [{ method: "popup", minutes: e.remind_min }] },
});

/** Mirrors events made in booq: new ones are added, changed ones updated. Deleting an event drops its copy in the route. */
async function syncOwnEvents(ws: string, base: string, token: string, out: { created: number; updated: number }) {
  const d = await db();
  const rows = await d.query<EventRow>(
    "select id, title, detail, starts_at, ends_at, remind_min, gcal_event_id, gcal_hash from events where workspace_id = $1 and ends_at > now() - interval '1 day'",
    [ws],
  );
  for (const e of rows) {
    const body = JSON.stringify(ownEventBody(e));
    if (e.gcal_event_id && e.gcal_hash === body) continue;
    let id = e.gcal_event_id;
    if (id) {
      try {
        await api(`${base}/${id}`, token, { method: "PUT", body });
        out.updated++;
      } catch (err) {
        if (!/not found|deleted/i.test((err as Error).message)) throw err;
        id = null;
      }
    }
    if (!id) {
      id = (await api<{ id: string }>(base, token, { method: "POST", body })).id;
      out.created++;
    }
    await d.query("update events set gcal_event_id = $2, gcal_hash = $3 where id = $1", [e.id, id, body]);
  }
}

export type GoogleEvent = { id: string; title: string; start: string; end: string; allDay: boolean; link: string | null };

/** Events in the connected calendar between two instants, without the ones booq itself put there. */
export async function listGoogleEvents(ws: string, from: Date, to: Date): Promise<{ connected: boolean; calendar: string | null; events: GoogleEvent[] }> {
  const name = tokenName("calendar", ws);
  const calId = await getRaw(`gcalid:${ws}`);
  if (!calId || !(await getRaw(name))) return { connected: false, calendar: null, events: [] };
  const token = await accessToken(name);
  const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events`);
  url.search = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "250" }).toString();
  const r = await api<{ items?: { id: string; status?: string; summary?: string; htmlLink?: string; start?: { dateTime?: string; date?: string }; end?: { dateTime?: string; date?: string } }[] }>(url.toString(), token);
  const ours = new Set(
    (await (await db()).query<{ gcal_event_id: string }>("select gcal_event_id from posts where workspace_id = $1 and gcal_event_id is not null union select gcal_event_id from events where workspace_id = $1 and gcal_event_id is not null", [ws])).map((x) => x.gcal_event_id),
  );
  const events = (r.items ?? [])
    .filter((e) => e.status !== "cancelled" && !ours.has(e.id) && (e.start?.dateTime || e.start?.date))
    .map((e) => ({
      id: e.id,
      title: e.summary?.trim() || "(No title)",
      start: (e.start?.dateTime ?? e.start?.date)!,
      end: (e.end?.dateTime ?? e.end?.date ?? e.start?.dateTime ?? e.start?.date)!,
      allDay: !e.start?.dateTime,
      link: e.htmlLink ?? null,
    }));
  return { connected: true, calendar: calId, events };
}

/** Removes the event of a post that is being deleted. */
export async function dropCalendarEvent(ws: string, eventId: string | null) {
  if (!eventId) return;
  try {
    const calId = await getRaw(`gcalid:${ws}`);
    if (!calId) return;
    const token = await accessToken(tokenName("calendar", ws));
    await api(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events/${eventId}`, token, { method: "DELETE" });
  } catch {
    /* the calendar entry may already be gone */
  }
}

/* ---------- YouTube upload ---------- */

export async function uploadToYouTube(accountId: string, file: { bytes: Uint8Array; mime: string }, meta: { title: string; description: string; aiLabel: boolean }): Promise<string> {
  const token = await accessToken(tokenName("youtube", accountId));
  const init = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json; charset=UTF-8",
      "x-upload-content-type": file.mime,
      "x-upload-content-length": String(file.bytes.byteLength),
    },
    body: JSON.stringify({
      snippet: { title: meta.title.slice(0, 100), description: meta.description.slice(0, 4900) },
      status: { privacyStatus: "public", selfDeclaredMadeForKids: false, containsSyntheticMedia: meta.aiLabel },
    }),
  });
  const loc = init.headers.get("location");
  if (!init.ok || !loc) throw new AppError(502, "youtube.init", `YouTube refused the upload: ${(await init.text()).slice(0, 200)}`);
  const up = await fetch(loc, { method: "PUT", headers: { "content-type": file.mime }, body: file.bytes });
  const j = (await up.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (!up.ok || !j.id) throw new AppError(502, "youtube.upload", `YouTube upload failed: ${j.error?.message ?? up.status}`);
  return j.id;
}
