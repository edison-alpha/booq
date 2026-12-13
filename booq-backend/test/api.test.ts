import { afterAll, beforeAll, expect, test } from "bun:test";

process.env.BOOQ_PGLITE_DIR = "memory://";
process.env.BOOQ_WORKER = "0";
process.env.APP_ORIGIN = "http://localhost:3500";
process.env.ANTHROPIC_API_KEY = "";
process.env.ELEVENLABS_API_KEY = "";

const { buildApp } = await import("../src/app.ts");
const { db, resetDbForTests } = await import("../src/lib/db/client.ts");
const { sessionCookie } = await import("../src/lib/auth.ts");

const app = buildApp();
let cookie = "";
const wsId = "w1";

async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const res = await app.handle(
    new Request(`http://localhost:3400/api${path}`, {
      method,
      headers: { cookie, origin: "http://localhost:3500", ...(body !== undefined ? { "content-type": "application/json" } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  );
  const text = await res.text();
  return { status: res.status, type: res.headers.get("content-type") ?? "", body: text ? JSON.parse(text) : undefined };
}

beforeAll(async () => {
  const d = await db();
  await d.query("insert into users (id, email, name, google_sub) values ('u1','owner@example.com','Owner','g1')");
  await d.query("insert into workspaces (id, name, owner_id) values ('w1','Test studio','u1')");
  await d.query("insert into members (id, workspace_id, user_id, email, name, role) values ('m1','w1','u1','owner@example.com','Owner','Owner')");
  cookie = (await sessionCookie("u1")).split(";")[0]!;
});
afterAll(resetDbForTests);

test("signed-out requests are rejected as problem+json", async () => {
  const saved = cookie;
  cookie = "";
  const r = await call("GET", "/shorts");
  cookie = saved;
  expect(r.status).toBe(401);
  expect(r.type).toContain("application/problem+json");
  expect(r.body.code).toBe("auth.unauthorized");
});

test("me and health", async () => {
  expect((await call("GET", "/me")).body.email).toBe("owner@example.com");
  expect((await call("GET", "/health")).body.ok).toBe(true);
});

test("a foreign origin cannot mutate with a cookie", async () => {
  const r = await call("POST", "/shorts", { title: "x", lengthSec: 30 }, { origin: "http://evil.example" });
  expect(r.status).toBe(403);
});

let shortId = "";
test("shorts: create, stage rules", async () => {
  const c = await call("POST", "/shorts", { title: "Cat knocks things", lengthSec: 30, platforms: ["TikTok"] });
  expect(c.status).toBe(200);
  expect(c.body.displayId).toBe("S-101");
  shortId = c.body.id;
  const bad = await call("PATCH", `/shorts/${shortId}`, { stage: "Published" });
  expect(bad.status).toBe(409);
  const list = await call("GET", "/shorts");
  expect(list.body.data.length).toBe(1);
});

test("script and storyboard review flow", async () => {
  const noScript = await call("POST", `/shorts/${shortId}/storyboard/generate`);
  expect(noScript.status).toBe(422);
  const put = await call("PUT", `/shorts/${shortId}/script`, {
    beats: [
      { kind: "Hook", text: "Why do cats push things off tables?" },
      { kind: "Beat", text: "They test gravity and your reaction." },
      { kind: "CTA", text: "Follow for part two." },
    ],
  });
  expect(put.status).toBe(200);
  const gen = await call("POST", `/shorts/${shortId}/storyboard/generate`);
  expect(gen.body.version).toBe(1);
  expect(gen.body.panels.length).toBe(3);
  const early = await call("POST", `/shorts/${shortId}/storyboard/submit-review`);
  expect(early.status).toBe(422);
  const panels = gen.body.panels.map((p: object) => ({ ...p, visual: "A cat paw nudging a glass" }));
  expect((await call("PUT", `/shorts/${shortId}/storyboard`, { panels })).status).toBe(200);
  expect((await call("POST", `/shorts/${shortId}/storyboard/approve`)).status).toBe(409);
  const noPictures = await call("POST", `/shorts/${shortId}/storyboard/submit-review`);
  expect(noPictures.status).toBe(422);
  expect(noPictures.body.code).toBe("storyboard.no_pictures");
  await (await db()).query("insert into assets (id, workspace_id, name, kind, size_label, meta, folder, storage_key, mime, size_bytes) values ('img1','w1','cat.png','Image','1 KB','','Storyboard','img1.png','image/png',1024)");
  for (const p of panels) expect((await call("PUT", `/shorts/${shortId}/storyboard/panels/${p.id}/keyframe`, { assetId: "img1" })).status).toBe(200);
  expect((await call("POST", `/shorts/${shortId}/storyboard/submit-review`)).body.status).toBe("in_review");
  const ok = await call("POST", `/shorts/${shortId}/storyboard/approve`);
  expect(ok.body.status).toBe("approved");
  expect(ok.body.panels.every((p: { locked: boolean }) => p.locked)).toBe(true);
  expect((await call("PUT", `/shorts/${shortId}/storyboard`, { panels })).status).toBe(409);
  expect((await call("POST", `/shorts/${shortId}/storyboard/new-version`)).body.version).toBe(2);
});

test("references validate their input", async () => {
  expect((await call("POST", `/shorts/${shortId}/references`, { kind: "link", title: "x", url: "not a link" })).status).toBe(400);
  const ok = await call("POST", `/shorts/${shortId}/references`, { kind: "link", title: "Great cat clip", url: "https://example.com/a" });
  expect(ok.status).toBe(200);
  expect((await call("DELETE", `/references/${ok.body.id}`)).status).toBe(204);
});

test("audio plan rejects same-language dubs and reports sfx failures honestly", async () => {
  const bad = await call("PUT", `/shorts/${shortId}/audio`, { language: "English", dub: { enabled: true, language: "English" } });
  expect(bad.status).toBe(400);
  const sfx = await call("POST", `/shorts/${shortId}/audio/sfx`, { label: "Glass", prompt: "A glass tipping over", atMs: 1200, panelId: null });
  expect(sfx.body.sfx.length).toBe(1);
  const gen = await call("POST", `/shorts/${shortId}/audio/sfx/${sfx.body.sfx[0].id}/generate`);
  expect(gen.status).toBe(503);
  expect(gen.body.code).toBe("provider.not_configured");
  expect((await call("GET", `/shorts/${shortId}/audio`)).body.sfx[0].status).toBe("failed");
});

test("producing is gated on an approved storyboard and a voice", async () => {
  const r = await call("POST", "/jobs", { type: "create_video", shortId });
  expect(r.status).toBe(409);
  expect(r.body.code).toBe("storyboard.not_approved");
});

test("jobs: cancel and retry rules", async () => {
  const j = await call("POST", "/jobs", { type: "script_generate", shortId });
  expect(j.status).toBe(200);
  expect(j.body.status).toBe("queued");
  expect((await call("POST", `/jobs/${j.body.id}:retry`)).status).toBe(409);
  const c = await call("POST", `/jobs/${j.body.id}:cancel`);
  expect(c.body.status).toBe("canceled");
  expect((await call("POST", `/jobs/${j.body.id}:cancel`)).status).toBe(409);
  const d = await call("GET", `/jobs/${j.body.id}`);
  expect(d.body.revisions.length).toBe(1);
});

test("worker stops a script job honestly when Claude is not configured", async () => {
  const j = await call("POST", "/jobs", { type: "script_generate", shortId });
  const { tick } = await import("../src/worker/index.ts");
  await tick();
  const d = await call("GET", `/jobs/${j.body.id}`);
  expect(d.body.status).toBe("waiting_provider");
  expect(d.body.errorCode).toBe("provider.not_configured");
});

test("accounts and posts rules", async () => {
  const acc = await call("POST", "/accounts", { platform: "TikTok", handle: "@test" });
  expect(acc.body.status).toBe("Connected");
  expect((await call("POST", "/accounts", { platform: "TikTok", handle: "@test" })).body.code).toBe("account.duplicate");
  const past = await call("POST", "/posts", { shortId, accountIds: [acc.body.id], when: "schedule", scheduledAt: "2020-01-01T00:00:00Z", captions: {}, labelAi: false });
  expect(past.body.code).toBe("post.in_past");
  const ok = await call("POST", "/posts", { shortId, accountIds: [acc.body.id], when: "queue", captions: {}, labelAi: false });
  expect(ok.status).toBe(200);
  expect(ok.body.data[0].status).toBe("scheduled");
  expect((await call("DELETE", `/posts/${ok.body.data[0].id}`)).status).toBe(204);
});

test("team: owner is protected, api keys are shown once", async () => {
  expect((await call("DELETE", "/members/m1")).body.code).toBe("member.owner");
  const inv = await call("POST", "/members", { email: "new@example.com", role: "Editor" });
  expect(inv.body.twoFactor).toBe("pending");
  const key = await call("POST", "/api-keys", { name: "ci" });
  expect(key.body.secret.startsWith("booq_")).toBe(true);
  expect((await call("GET", "/api-keys")).body.data[0].secret).toBeUndefined();
  const viaKey = await app.handle(new Request("http://localhost:3400/api/me", { headers: { authorization: `Bearer ${key.body.secret}` } }));
  expect(viaKey.status).toBe(200);
});

test("budget rule, prefs, integrations, analytics, agent, inbox", async () => {
  expect((await call("PATCH", `/workspaces/${wsId}`, { dailyBudgetUsd: 50, monthlyBudgetUsd: 10 })).status).toBe(400);
  expect((await call("PATCH", "/prefs", { weeklyDigest: true })).body.weeklyDigest).toBe(true);
  const ints = await call("GET", "/integrations");
  expect(ints.body.data.find((i: { id: string }) => i.id === "claude").enabled).toBe(false);
  const an = await call("GET", "/analytics?range=7d");
  expect(an.status).toBe(200);
  expect(an.body.viewsSeries.length).toBe(7);
  expect((await call("POST", "/agent/messages", { text: "hi" })).body.code).toBe("provider.not_configured");
  const ing = await call("POST", "/inbox/ingest", { messages: [{ externalId: "1", username: "a", platform: "TikTok", text: "Brand deal?" }] });
  expect(ing.body.data[0].tag).toBe("Needs a human");
  expect((await call("POST", `/inbox/${ing.body.data[0].id}/reply`, { text: "" })).status).toBe(400);
});

test("assets: metadata create, in-use delete blocked", async () => {
  const a = await call("POST", "/assets", { name: "cat.mp4", kind: "Video", size: "12 MB" });
  expect(a.status).toBe(200);
  await call("POST", `/shorts/${shortId}/references`, { kind: "asset", title: "cat", assetId: a.body.id });
  expect((await call("DELETE", `/assets/${a.body.id}`)).body.code).toBe("asset.in_use");
});

test("connectors: keys saved from the app are used, encrypted and removable", async () => {
  const bad = await call("PUT", "/integrations/claude/credentials", { apiKey: "short" });
  expect(bad.status).toBe(400);
  const ok = await call("PUT", "/integrations/claude/credentials", { apiKey: "sk-test-1234567890" });
  expect(ok.body.enabled).toBe(true);
  const [row] = await (await db()).query<{ value_enc: string }>("select value_enc from provider_secrets where name = 'anthropic_api_key'");
  expect(row!.value_enc).not.toContain("sk-test");
  expect((await call("DELETE", "/integrations/claude/credentials")).status).toBe(204);
  expect((await call("GET", "/integrations/claude")).body.enabled).toBe(false);
  expect((await call("PUT", "/integrations/freetts/credentials", { url: "not a url" })).status).toBe(400);
  expect((await call("PUT", "/integrations/notion/credentials", { apiKey: "x".repeat(12) })).status).toBe(400);
});

test("front ends on the allowed list can call the API, others cannot", async () => {
  const res = await app.handle(new Request("http://localhost:3400/api/health", { headers: { origin: "http://localhost:3500" } }));
  expect(res.headers.get("access-control-allow-origin")).toBe("http://localhost:3500");
  const bad = await call("POST", "/shorts", { title: "x", lengthSec: 30 }, { origin: "https://evil.example" });
  expect(bad.status).toBe(403);
});

test("publishing: Google link URL, signed file links, and a due post that stops with a real reason", async () => {
  process.env.GOOGLE_CLIENT_ID = "client-id";
  const cal = await call("POST", "/connect/google", { kind: "calendar", app: "http://localhost:3500" });
  expect(cal.status).toBe(200);
  const u = new URL(cal.body.url);
  expect(u.hostname).toBe("accounts.google.com");
  expect(u.searchParams.get("scope")).toContain("calendar.events");
  expect(u.searchParams.get("access_type")).toBe("offline");
  expect(u.searchParams.get("state")!.startsWith("link.")).toBe(true);

  const { publicFileUrl, validSignature } = await import("../src/lib/publish.ts");
  const key = "11111111-1111-1111-1111-111111111111.mp4";
  const link = new URL(publicFileUrl(key));
  expect(validSignature(key, link.searchParams.get("e"), link.searchParams.get("s"))).toBe(true);
  expect(validSignature(key, link.searchParams.get("e"), "0".repeat(32))).toBe(false);
  const forged = await app.handle(new Request(`http://localhost:3400/api/public/files/${key}?e=9999999999&s=bad`));
  expect(forged.status).toBe(404);

  const d = await db();
  await d.query("insert into accounts (id, workspace_id, platform, handle, credential_ref) values ('acc-pub','w1','Instagram','@pub','ayrshare')");
  const [{ id: shortId }] = await d.query<{ id: string }>("select id from shorts where workspace_id = 'w1' limit 1");
  await d.query("insert into posts (id, workspace_id, short_id, account_id, platform, title, scheduled_at, status) values ('p-due','w1',$1,'acc-pub','Instagram','Due post', now() - interval '1 minute','scheduled')", [shortId]);
  const { tick } = await import("../src/worker/index.ts");
  await tick();
  const [p] = await d.query<{ status: string; note: string }>("select status, note from posts where id = 'p-due'");
  expect(p.status).toBe("failed");
  expect(p.note).toContain("No final video");
});

test("agent: model list is honest and a bad model is rejected", async () => {
  const m = await call("GET", "/agent/models");
  expect(m.status).toBe(200);
  expect(Array.isArray(m.body.models)).toBe(true);
  expect((await call("POST", "/agent/messages", { text: "hi", provider: "claude" })).body.code).toBe("provider.not_configured");
});

test("import: an uploaded video becomes a ready-to-post short with a final video", async () => {
  const form = new FormData();
  form.set("file", new File([new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112])], "clip.mp4", { type: "video/mp4" }));
  form.set("title", "Agent made clip");
  form.set("platforms", "TikTok,Nope");
  form.set("caption", "Caption here");
  const res = await app.handle(new Request("http://localhost:3400/api/shorts/import", { method: "POST", headers: { cookie, origin: "http://localhost:3500" }, body: form }));
  const body = (await res.json()) as { id: string; stage: string; platforms: string[]; assetId: string };
  expect(res.status).toBe(200);
  expect(body.stage).toBe("Ready to post");
  expect(body.platforms).toEqual(["TikTok"]);
  const use = await (await db()).query("select role from asset_usages where short_id = $1 and asset_id = $2", [body.id, body.assetId]);
  expect(use[0]?.role).toBe("final");
  const bad = new FormData();
  bad.set("file", new File(["x"], "notes.txt"));
  const r2 = await app.handle(new Request("http://localhost:3400/api/shorts/import", { method: "POST", headers: { cookie, origin: "http://localhost:3500" }, body: bad }));
  expect(r2.status).toBe(400);
});

test("upload ticket: a one-time address takes the file without any login", async () => {
  const t = await call("POST", "/uploads/ticket", { title: "From ticket", platforms: "YouTube" });
  expect(t.status).toBe(200);
  expect(t.body.curl).toContain("/api/uploads/");
  const path = new URL(t.body.url).pathname;
  const send = () => {
    const form = new FormData();
    form.set("file", new File([new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112])], "clip.mp4", { type: "video/mp4" }));
    return app.handle(new Request(`http://localhost:3400${path}`, { method: "POST", body: form }));
  };
  const ok = await send();
  const body = (await ok.json()) as { title: string; stage: string; platforms: string[] };
  expect(ok.status).toBe(200);
  expect(body.title).toBe("From ticket");
  expect(body.stage).toBe("Ready to post");
  expect(body.platforms).toEqual(["YouTube"]);
  expect((await send()).status).toBe(409);
  const bad = await app.handle(new Request("http://localhost:3400/api/uploads/not-a-ticket", { method: "POST", body: new FormData() }));
  expect(bad.status).toBe(401);
});

test("projects and tasks: create, move, comment, attach, filter", async () => {
  const p = await call("POST", "/projects", { name: "Launch week" });
  expect(p.status).toBe(200);
  expect(p.body.displayId).toBe("P-1");
  const t = await call("POST", "/tasks", { projectId: p.body.id, title: "Edit teaser", priority: "high", dueDate: "2026-12-20", assigneeId: "m1" });
  expect(t.status).toBe(200);
  expect(t.body.displayId).toBe("T-1");
  expect(t.body.assigneeName).toBe("Owner");
  expect((await call("POST", "/tasks", { projectId: p.body.id, title: "x", assigneeId: "nobody" })).status).toBe(400);
  const moved = await call("PATCH", `/tasks/${t.body.id}`, { status: "done" });
  expect(moved.body.status).toBe("done");
  expect(moved.body.completedAt).not.toBeNull();
  expect((await call("GET", `/tasks?project=${p.body.id}&status=done`)).body.data).toHaveLength(1);
  expect((await call("GET", "/tasks?mine=1")).body.data).toHaveLength(1);
  const c = await call("POST", `/tasks/${t.body.id}/comments`, { body: "Looks good" });
  expect(c.body.data[0].author).toBe("Owner");
  const form = new FormData();
  form.set("file", new File([new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112])], "teaser.mp4", { type: "video/mp4" }));
  const att = await app.handle(new Request(`http://localhost:3400/api/tasks/${t.body.id}/attachments`, { method: "POST", headers: { cookie, origin: "http://localhost:3500" }, body: form }));
  const attBody = (await att.json()) as { data: { name: string; kind: string; stored: boolean }[] };
  expect(att.status).toBe(200);
  expect(attBody.data[0]).toMatchObject({ name: "teaser.mp4", kind: "Video", stored: true });
  const detail = await call("GET", `/tasks/${t.body.id}`);
  expect(detail.body.attachments).toBe(1);
  expect(detail.body.commentList).toHaveLength(1);
  expect((await call("GET", "/projects")).body.data[0]).toMatchObject({ tasks: 1, done: 1 });
  expect((await call("DELETE", `/tasks/${t.body.id}`)).status).toBe(204);
});

test("custom statuses with groups, and project docs", async () => {
  const p = await call("POST", "/projects", { name: "Statuses" });
  expect(p.body.statuses.map((x: any) => x.name)).toEqual(["Backlog", "To do", "In progress", "In review", "Done", "Complete"]);
  const added = await call("POST", `/projects/${p.body.id}/statuses`, { name: "Blocked", color: "#ef4444", group: "active" });
  expect(added.status).toBe(200);
  expect((await call("POST", `/projects/${p.body.id}/statuses`, { name: "blocked", color: "#ef4444", group: "active" })).status).toBe(400);
  const blocked = added.body.data.find((x: any) => x.name === "Blocked");
  const t = await call("POST", "/tasks", { projectId: p.body.id, title: "Stuck", status: "Blocked" });
  expect(t.body).toMatchObject({ status: blocked.key, statusName: "Blocked", statusColor: "#ef4444", statusGroup: "active" });
  expect((await call("POST", "/tasks", { projectId: p.body.id, title: "Bad", status: "Nope" })).status).toBe(400);
  expect((await call("PATCH", `/statuses/${blocked.id}`, { color: "#0ea5e9", group: "done" })).status).toBe(200);
  const after = await call("GET", `/tasks/${t.body.id}`);
  expect(after.body).toMatchObject({ statusColor: "#0ea5e9", statusGroup: "done" });
  expect(after.body.completedAt).not.toBeNull();
  expect((await call("DELETE", `/statuses/${blocked.id}`)).status).toBe(400);
  const todo = added.body.data.find((x: any) => x.key === "todo");
  expect((await call("DELETE", `/statuses/${blocked.id}?moveTo=${todo.id}`)).status).toBe(204);
  expect((await call("GET", `/tasks/${t.body.id}`)).body.status).toBe("todo");
  const d = await call("POST", `/projects/${p.body.id}/docs`, { title: "Brief", body: "Hello" });
  expect(d.status).toBe(200);
  expect((await call("PATCH", `/docs/${d.body.id}`, { body: "Hello world" })).body.body).toBe("Hello world");
  expect((await call("GET", `/projects/${p.body.id}/docs`)).body.data).toHaveLength(1);
  expect((await call("DELETE", `/docs/${d.body.id}`)).status).toBe(204);
});

test("spaces, folders, lists and docs nest the way the sidebar shows them", async () => {
  const sp = await call("POST", "/spaces", { name: "Studio", color: "#ef4444" });
  expect(sp.status).toBe(200);
  const fo = await call("POST", "/folders", { spaceId: sp.body.id, name: "Series" });
  expect(fo.body.spaceId).toBe(sp.body.id);
  const list = await call("POST", "/projects", { name: "In folder", folderId: fo.body.id });
  expect(list.body).toMatchObject({ spaceId: sp.body.id, folderId: fo.body.id });
  const other = await call("POST", "/spaces", { name: "Other" });
  expect((await call("POST", "/projects", { name: "Bad", spaceId: other.body.id, folderId: fo.body.id })).status).toBe(400);
  const doc = await call("POST", "/docs", { title: "Brief", spaceId: sp.body.id, folderId: fo.body.id });
  expect(doc.body).toMatchObject({ projectId: null, folderId: fo.body.id });
  expect((await call("GET", "/docs")).body.data.some((d: any) => d.id === doc.body.id)).toBe(true);
  expect((await call("DELETE", `/folders/${fo.body.id}`)).status).toBe(204);
  const moved = (await call("GET", "/projects")).body.data.find((p: any) => p.id === list.body.id);
  expect(moved).toMatchObject({ spaceId: sp.body.id, folderId: null });
  expect((await call("GET", `/docs/${doc.body.id}`)).body.folderId).toBeNull();
  expect((await call("DELETE", `/spaces/${sp.body.id}`)).status).toBe(204);
  const loose = (await call("GET", "/projects")).body.data.find((p: any) => p.id === list.body.id);
  expect(loose.spaceId).toBeNull();
  expect((await call("GET", "/spaces")).body.spaces.map((x: any) => x.name)).toEqual(["Other"]);
});

test("agent project tools read and write real tasks", async () => {
  const { runPmTool } = await import("../src/routes/projects.ts");
  const who = { id: "u1", name: "Owner" };
  const proj = await call("POST", "/projects", { name: "Agent project" });
  const made = await runPmTool("w1", who, "create_task", { project: "Agent project", title: "Cut the intro", priority: "urgent", assignee: "me", due_date: "2026-12-24" });
  expect(made?.text).toContain("Created T-");
  const id = made!.text.match(/T-\d+/)![0];
  expect((await runPmTool("w1", who, "create_task", { project: "Nope", title: "x" }))?.text).toContain("No project");
  expect((await runPmTool("w1", who, "update_task", { id, status: "review", assignee: "none" }))?.text).toContain("review");
  expect((await runPmTool("w1", who, "comment_task", { id, body: "Check the hook" }))?.detail).toBe("commented");
  const listed = JSON.parse((await runPmTool("w1", who, "list_tasks", { project: proj.body.displayId, status: "review" }))!.text);
  expect(listed[0]).toMatchObject({ id, status: "review", priority: "urgent", assignee: null });
  const got = JSON.parse((await runPmTool("w1", who, "get_task", { id }))!.text);
  expect(got.comments[0]).toContain("Check the hook");
  expect(await runPmTool("w1", who, "list_shorts", {})).toBeNull();
});

test("a task can have several assignees and raises a due alert once", async () => {
  const d = await db();
  await d.query("insert into members (id, workspace_id, email, name, role) values ('m2','w1','sam@example.com','Sam','Editor')");
  const p = await call("POST", "/projects", { name: "Alerts" });
  const today = new Date().toISOString().slice(0, 10);
  const t = await call("POST", "/tasks", { projectId: p.body.id, title: "Ship it", assigneeIds: ["m1", "m2"], dueDate: today });
  expect(t.status).toBe(200);
  expect(t.body.assignees.map((a: any) => a.name)).toEqual(["Owner", "Sam"]);
  expect(t.body.assigneeId).toBe("m1");
  const one = await call("PATCH", `/tasks/${t.body.id}`, { assigneeIds: ["m2"] });
  expect(one.body.assignees.map((a: any) => a.id)).toEqual(["m2"]);
  expect(one.body.assigneeId).toBe("m2");
  expect((await call("PATCH", `/tasks/${t.body.id}`, { assigneeIds: ["nobody"] })).status).toBe(400);
  const { runDueAlerts } = await import("../src/routes/projects.ts");
  expect(await runDueAlerts()).toBe(1);
  expect(await runDueAlerts()).toBe(0);
  const list = await call("GET", "/notifications");
  expect(list.body.data.some((n: any) => n.kind === "Tasks" && n.title.includes("due today"))).toBe(true);
  await call("PATCH", `/tasks/${t.body.id}`, { dueDate: today });
  expect(await runDueAlerts()).toBe(1);
});

test("a status keeps the icon it was given", async () => {
  const p = await call("POST", "/projects", { name: "Icons" });
  const added = await call("POST", `/projects/${p.body.id}/statuses`, { name: "Waiting", color: "#f59e0b", group: "active", icon: "pause" });
  const waiting = added.body.data.find((s: any) => s.name === "Waiting");
  expect(waiting.icon).toBe("pause");
  const changed = await call("PATCH", `/statuses/${waiting.id}`, { icon: "flag" });
  expect(changed.body.data.find((s: any) => s.id === waiting.id).icon).toBe("flag");
  const t = await call("POST", "/tasks", { projectId: p.body.id, title: "x", status: "Waiting" });
  expect(t.body.statusIcon).toBe("flag");
});

test("a workspace keeps its icon and colour", async () => {
  const r = await call("PATCH", "/workspaces/w1", { icon: "heart", color: "#ef4444" });
  expect(r.status).toBe(200);
  expect(r.body.icon).toBe("heart");
  expect(r.body.color).toBe("#ef4444");
  expect((await call("PATCH", "/workspaces/w1", { color: "red" })).status).toBe(400);
});

test("a task keeps a topic, tags and where it was published", async () => {
  const p = await call("POST", "/projects", { name: "Shorts series" });
  const t = await call("POST", "/tasks", { projectId: p.body.id, title: "Selat Malaka", topic: "Geografi", labels: ["shorts"], publications: [{ platform: "YouTube", state: "planned" }, { platform: "YouTube", state: "planned" }] });
  expect(t.body.topic).toBe("Geografi");
  expect(t.body.labels).toEqual(["shorts"]);
  expect(t.body.publications).toHaveLength(1);
  expect(t.body.publications[0].at).toBeNull();
  const live = await call("PATCH", `/tasks/${t.body.id}`, { publications: [{ platform: "YouTube", state: "published", url: "https://youtu.be/x" }, { platform: "TikTok", state: "planned" }] });
  const at = live.body.publications.find((x: { platform: string }) => x.platform === "YouTube").at;
  expect(at).not.toBeNull();
  const again = await call("PATCH", `/tasks/${t.body.id}`, { publications: [{ platform: "YouTube", state: "published", url: "https://youtu.be/y" }] });
  expect(again.body.publications[0].at).toBe(at);
  expect(again.body.publications[0].url).toBe("https://youtu.be/y");
  expect((await call("PATCH", `/tasks/${t.body.id}`, { publications: [{ platform: "Myspace", state: "planned" }] })).status).toBe(400);
});

test("the backfill gives old tasks a topic, tags and publications", async () => {
  const d = await db();
  const { MIGRATIONS } = await import("../src/lib/db/schema.ts");
  await d.query("insert into shorts (id, workspace_id, display_id, title, series, stage, platforms, tags, created_by) values ('sh1','w1','S-1','Selat Malaka #Shorts #Geografi','Nusantara','Published','[\"TikTok\",\"YouTube\"]','[\"selat\"]','u1')");
  const [proj] = await d.query<{ id: string }>("select id from projects limit 1");
  await d.query("insert into tasks (id, workspace_id, project_id, display_id, title, source_short_id) values ('tbf1','w1',$1,'T-900','Arus Lintas #Shorts #Geografi','sh1'), ('tbf2','w1',$1,'T-901','Plain #Geografi #fyp #Shorts',null)", [proj!.id]);
  const sql = MIGRATIONS.find((m) => m.id === "018_topics_publications")!.sql;
  for (const s of sql.split(/;\s*\n/).map((x) => x.trim()).filter((x) => x && !/^(alter table|create index)/.test(x))) await d.query(s);
  const [a] = await d.query<{ topic: string; labels: string[]; publications: { platform: string; state: string }[] }>("select topic, labels, publications from tasks where id = 'tbf1'");
  expect(a!.topic).toBe("Nusantara");
  expect(a!.labels).toEqual(["Shorts", "Geografi", "selat"]);
  expect(a!.publications.map((x) => `${x.platform}:${x.state}`)).toEqual(["TikTok:published", "YouTube:published"]);
  const [b] = await d.query<{ topic: string; labels: string[]; publications: unknown[] }>("select topic, labels, publications from tasks where id = 'tbf2'");
  expect(b!.topic).toBe("Geografi");
  expect(b!.labels).toEqual(["Geografi", "fyp", "Shorts"]);
  expect(b!.publications).toEqual([]);
});

test("a member's activity counts their real tasks and comments", async () => {
  const p = await call("POST", "/projects", { name: "Activity" });
  const t = await call("POST", "/tasks", { projectId: p.body.id, title: "Mine", assigneeIds: ["m1"] });
  const before = (await call("GET", "/members/m1/activity")).body;
  expect(before.openTasks).toBeGreaterThanOrEqual(1);
  await call("POST", `/tasks/${t.body.id}/comments`, { body: "Looks good" });
  const after = (await call("GET", "/members/m1/activity")).body;
  expect(after.comments).toBe(before.comments + 1);
  expect(after.recentComments[0]).toMatchObject({ body: "Looks good", taskId: t.body.id, taskDisplayId: t.body.displayId });
  await call("PATCH", `/tasks/${t.body.id}`, { status: "done" });
  const done = (await call("GET", "/members/m1/activity")).body;
  expect(done.doneThisMonth).toBeGreaterThanOrEqual(1);
  expect(done.openTasks).toBe(before.openTasks - 1);
  expect((await call("GET", "/members/nobody/activity")).status).toBe(404);
});

test("events are scheduled in booq, remind through notifications, and need no Google", async () => {
  const { runEventReminders } = await import("../src/routes/events.ts");
  await (await db()).query("update workspaces set timezone = 'Asia/Jakarta' where id = 'w1'");
  const made = await call("POST", "/events", { title: "Shoot day", startsAt: "2026-12-14T09:00" });
  expect(made.status).toBe(200);
  // 09:00 in Jakarta (UTC+7) is 02:00 UTC, and an event without an end lasts half an hour.
  expect(made.body).toMatchObject({ startsAt: "2026-12-14T02:00:00.000Z", endsAt: "2026-12-14T02:30:00.000Z", remindMin: 15, onGoogle: false });
  expect(made.body.startsLocal).toContain("09:00");
  const listed = await call("GET", "/events?from=2026-12-14T00:00:00Z&to=2026-12-15T00:00:00Z");
  expect(listed.body.data.map((e: { id: string }) => e.id)).toContain(made.body.id);
  expect((await call("GET", "/events?from=2026-12-20T00:00:00Z&to=2026-12-21T00:00:00Z")).body.data).toHaveLength(0);

  expect((await call("POST", "/events", { title: "Backwards", startsAt: "2026-12-14T10:00", endsAt: "2026-12-14T09:00" })).status).toBe(400);
  expect((await call("POST", "/events", { title: "", startsAt: "2026-12-14T10:00" })).status).toBe(400);

  const soon = new Date(Date.now() + 10 * 60_000).toISOString();
  const near = await call("POST", "/events", { title: "Review call", startsAt: soon, remindMin: 15, detail: "Bring the cut" });
  const unread = async () => (await call("GET", "/notifications")).body.data.filter((n: { kind: string }) => n.kind === "Events");
  expect(await runEventReminders()).toBe(1);
  const [n] = await unread();
  expect(n.title).toMatch(/^Review call starts in \d+ min$/);
  expect(n.detail).toContain("Bring the cut");
  expect(await runEventReminders()).toBe(0);

  // Moving it clears the mark, so it reminds again for the new time.
  await call("PATCH", `/events/${near.body.id}`, { startsAt: new Date(Date.now() + 5 * 60_000).toISOString() });
  expect(await runEventReminders()).toBe(1);
  // Moving only the start keeps its length.
  const moved = await call("PATCH", `/events/${made.body.id}`, { startsAt: "2026-12-15T09:00" });
  expect(moved.body.endsAt).toBe("2026-12-15T02:30:00.000Z");
  // No reminder when it is switched off.
  await call("PATCH", `/events/${near.body.id}`, { remindMin: null, startsAt: new Date(Date.now() + 2 * 60_000).toISOString() });
  expect(await runEventReminders()).toBe(0);

  expect((await call("DELETE", `/events/${made.body.id}`)).status).toBe(204);
  expect((await call("PATCH", `/events/${made.body.id}`, { title: "x" })).status).toBe(404);
});

test("account readings turn into growth: totals, change per day, insights, and a cheap unchanged answer", async () => {
  const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
  const sent = await call("POST", "/metrics", {
    readings: [
      { platform: "tiktok", handle: "@Studio", at: ago(3), followers: 1000, views: 5000 },
      { platform: "TikTok", handle: "studio", at: ago(1), followers: 1060, views: 5400, likes: 90 },
      { platform: "Instagram", handle: "studio.ig", at: ago(2), followers: 200 },
    ],
  });
  expect(sent.body).toEqual({ saved: 3, accounts: 2 });

  const g = (await call("GET", "/growth?range=24h")).body;
  expect(g.accounts).toHaveLength(2);
  const tt = g.accounts.find((a: { platform: string }) => a.platform === "TikTok");
  expect(tt.handle).toBe("studio");
  expect(tt.latest).toMatchObject({ followers: 1060, views: 5400, likes: 90 });
  // 60 more followers over the 2 hours between the readings is 720 a day.
  expect(tt.change.followers).toEqual({ from: 1000, to: 1060, delta: 60, pct: 6, perDay: 720 });
  expect(tt.change.likes).toBeUndefined();
  expect(g.totals.followers).toEqual({ value: 1260, delta: 60 });
  expect(g.insights.some((i: string) => i.includes("gained +60 followers"))).toBe(true);

  // Asking again with the version it was given costs nothing.
  const again = (await call("GET", `/growth?range=24h&since=${encodeURIComponent(g.version)}`)).body;
  expect(again).toEqual({ unchanged: true, version: g.version });
  // With wait set, the answer is held until the time is up when nothing arrives...
  const t0 = Date.now();
  const held = (await call("GET", `/growth?range=24h&since=${encodeURIComponent(g.version)}&wait=1`)).body;
  expect(held.unchanged).toBe(true);
  expect(Date.now() - t0).toBeGreaterThanOrEqual(900);
  // ...and comes back at once when a reading lands while it waits.
  const waiting = call("GET", `/growth?range=24h&since=${encodeURIComponent(g.version)}&wait=10`);
  await new Promise((r) => setTimeout(r, 300));
  const t1 = Date.now();
  await call("POST", "/metrics", { readings: [{ platform: "Instagram", handle: "studio.ig", followers: 205 }] });
  const woke = (await waiting).body;
  expect(woke.unchanged).toBeUndefined();
  expect(Date.now() - t1).toBeLessThan(4000);
  g.version = woke.version;
  await call("POST", "/metrics", { readings: [{ platform: "TikTok", handle: "studio", followers: 1100 }] });
  const fresh = (await call("GET", `/growth?range=24h&since=${encodeURIComponent(g.version)}`)).body;
  expect(fresh.unchanged).toBeUndefined();
  expect(fresh.accounts.find((a: { platform: string }) => a.platform === "TikTok").latest.followers).toBe(1100);
  // An hour range only holds the readings just sent: the older ones are an hour or more old.
  const hour = (await call("GET", "/growth?range=1h")).body;
  const hourTt = hour.accounts.find((a: { platform: string }) => a.platform === "TikTok");
  expect(hourTt.readings).toBe(1);
  expect(hourTt.change.followers).toBeUndefined();
  expect(hour.accounts.map((a: { platform: string }) => a.platform)).toEqual(["TikTok", "Instagram"]);

  expect((await call("POST", "/metrics", { readings: [{ platform: "Myspace", handle: "x", followers: 1 }] })).status).toBe(400);
  expect((await call("POST", "/metrics", { readings: [{ platform: "X", handle: "x" }] })).status).toBe(400);
  expect((await call("POST", "/metrics", { readings: [{ platform: "X", handle: "x", followers: -5 }] })).status).toBe(400);
  expect((await call("POST", "/metrics", { readings: [{ platform: "X", handle: "x", followers: 5, at: new Date(Date.now() + 3_600_000).toISOString() }] })).status).toBe(400);
  expect((await call("POST", "/metrics", { readings: [] })).status).toBe(400);

  expect((await call("DELETE", "/growth/accounts?platform=TikTok&handle=@STUDIO")).status).toBe(204);
  expect((await call("GET", "/growth?range=24h")).body.accounts.map((a: { platform: string }) => a.platform)).toEqual(["Instagram"]);
  expect((await call("DELETE", "/growth/accounts?platform=TikTok&handle=studio")).status).toBe(404);
});
