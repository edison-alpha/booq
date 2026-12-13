import { installedSkills } from "../lib/hermes.ts";
import { addDoc, listDocs, pdfText, removeDoc } from "../lib/brand-docs.ts";
import type { AnyElysia } from "elysia";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { Prefs } from "@booq/api-types";
import { DOC_KINDS, ROLES } from "@booq/api-types";
import { sha256 } from "../lib/auth.ts";
import { spentThisMonth } from "../lib/ai/budget.ts";
import { conflict, forbidden, invalid } from "../lib/errors.ts";
import { newId, noContent, parse } from "../lib/http.ts";
import * as map from "../lib/map.ts";
import { guarded, json, one, q } from "./kit.ts";

const DEFAULT_PREFS: Prefs = {
  notifyFail: true,
  notifyReady: true,
  notifyBudget: true,
  weeklyDigest: false,
  agentAskPost: true,
  agentAskSpend: true,
  agentRead: true,
  agentReply: false,
  gcalCreate: true,
  gcalMove: true,
  gcalBlock: false,
  require2fa: false,
};

async function onlyInstalled(names: string[]) {
  const have = new Set((await installedSkills()).map((s) => s.name));
  const bad = names.filter((n) => !have.has(n));
  if (bad.length) throw invalid(`These skills are not installed: ${bad.join(", ")}. Add them under Integrations, Hermes first.`);
  return [...new Set(names)];
}

async function workspaceRow(id: string, userId: string) {
  const [r] = await q(
    `select w.*, (select count(*)::int from shorts s where s.workspace_id = w.id and s.deleted_at is null) as shorts,
            (select count(*)::int from accounts x where x.workspace_id = w.id) as accounts,
            (select count(*)::int from members m where m.workspace_id = w.id) as members
       from workspaces w join members me on me.workspace_id = w.id and me.user_id = $2 where w.id = $1`,
    [id, userId],
  );
  if (!r) throw invalid("Workspace not found.");
  return map.workspace(r, await spentThisMonth(id));
}

async function memberDto(id: string, workspaceId: string) {
  const r = await one("select * from members where id = $1 and workspace_id = $2", [id, workspaceId], "Member");
  return map.member(r, await namesFor(r.email as string));
}

const namesFor = async (email: string) => (await q<{ name: string }>("select w.name from members m join workspaces w on w.id = m.workspace_id where m.email = $1 order by w.created_at", [email])).map((x) => x.name);

export function workspaceRoutes(app: AnyElysia) {
  /* ---------- brand library: PRD, brand assets, brand kit (md or pdf) ---------- */
  app.get("/workspace-docs", guarded(async (_c, a) => ({ data: await listDocs(a.workspaceId) })));
  app.post(
    "/workspace-docs",
    guarded(
      async ({ body }, a) => {
        const v = parse(
          z.object({
            kind: z.enum(DOC_KINDS),
            name: z.string().trim().min(1, "Give the document a name.").max(120),
            format: z.enum(["md", "pdf"]),
            /** Markdown text, or the PDF as base64. */
            data: z.string().min(1, "The file is empty.").max(12_000_000),
          }),
          body,
        );
        const text = v.format === "pdf" ? await pdfText(v.data) : v.data;
        return { data: await addDoc(a.workspaceId, { kind: v.kind, name: v.name, source: v.format, text }) };
      },
      "Editor",
      "add documents",
    ),
  );
  app.delete(
    "/workspace-docs/:id",
    guarded(async ({ params }, a) => {
      await removeDoc(a.workspaceId, params.id);
      return noContent();
    }, "Editor", "remove documents"),
  );

  /* ---------- workspaces ---------- */
  app.get("/workspaces", guarded(async (_c, a) => {
    const ids = await q<{ workspace_id: string }>("select workspace_id from members where user_id = $1", [a.user.id]);
    return { data: await Promise.all(ids.map((r) => workspaceRow(r.workspace_id, a.user.id))), nextCursor: null };
  }));
  app.get("/workspaces/:id", guarded(({ params }, a) => workspaceRow(params.id, a.user.id)));

  app.post(
    "/workspaces",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ name: z.string().trim().min(1, "Workspace name is required.") }), body);
        const id = newId();
        await q("insert into workspaces (id, name, owner_id) values ($1,$2,$3)", [id, v.name, a.user.id]);
        await q("insert into members (id, workspace_id, user_id, email, name, role, two_factor) values ($1,$2,$3,$4,$5,'Owner','off')", [newId(), id, a.user.id, a.user.email, a.user.name]);
        return workspaceRow(id, a.user.id);
      },
      "Admin",
      "create workspaces",
    ),
  );

  const WsPatch = z.object({
    name: z.string().trim().min(1).optional(),
    icon: z.string().max(20).optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    brandVoice: z.string().optional(),
    postingTimes: z.array(z.string().regex(/^\d{2}:\d{2}$/)).optional(),
    dailyBudgetUsd: z.number().min(0).optional(),
    monthlyBudgetUsd: z.number().min(0).optional(),
    about: z.string().optional(),
    language: z.enum(["Indonesian", "English", "Both"]).optional(),
    timezone: z.string().optional(),
    skills: z.array(z.string().regex(/^[\w.-]{1,64}$/)).max(12).optional(),
    visualStyle: z.string().max(1500).optional(),
  });

  app.patch(
    "/workspaces/:id",
    guarded(
      async ({ params, body }, a) => {
        const cur = await workspaceRow(params.id, a.user.id);
        const v = parse(WsPatch, body);
        const daily = v.dailyBudgetUsd ?? cur.dailyBudgetUsd;
        const monthly = v.monthlyBudgetUsd ?? cur.monthlyBudgetUsd;
        if (daily > monthly) throw invalid("The daily limit cannot exceed the monthly limit.");
        await q(
          `update workspaces set name = coalesce($2, name), brand_voice = coalesce($3, brand_voice), posting_times = coalesce($4::jsonb, posting_times),
             daily_budget_usd = $5, monthly_budget_usd = $6, about = coalesce($7, about), language = coalesce($8, language), timezone = coalesce($9, timezone), skills = coalesce($10::jsonb, skills), visual_style = coalesce($11, visual_style), icon = coalesce($12, icon), color = coalesce($13, color) where id = $1`,
          [params.id, v.name ?? null, v.brandVoice ?? null, v.postingTimes ? json(v.postingTimes) : null, daily, monthly, v.about ?? null, v.language ?? null, v.timezone ?? null, v.skills ? json(await onlyInstalled(v.skills)) : null, v.visualStyle ?? null, v.icon ?? null, v.color ?? null],
        );
        return workspaceRow(params.id, a.user.id);
      },
      "Admin",
      "edit workspace settings",
    ),
  );

  app.delete(
    "/workspaces/:id",
    guarded(
      async ({ params }, a) => {
        await workspaceRow(params.id, a.user.id);
        const [n] = await q<{ n: number }>("select count(*)::int as n from members where user_id = $1", [a.user.id]);
        if ((n?.n ?? 0) < 2) throw conflict("workspace.last", "There must be at least one workspace.");
        if (a.workspaceId === params.id) throw conflict("workspace.active", "Switch to another workspace before deleting this one.");
        // Deleting a workspace takes everything in it, so only the owner may do it.
        const [m] = await q("select role from members where workspace_id = $1 and user_id = $2", [params.id, a.user.id]);
        if (m?.role !== "Owner") throw forbidden("Only the owner can delete a workspace.");
        await q("delete from jobs where workspace_id = $1", [params.id]);
        await q("delete from shorts where workspace_id = $1", [params.id]);
        await q("delete from workspaces where id = $1", [params.id]);
        return noContent();
      },
      "Owner",
      "delete workspaces",
    ),
  );

  /* ---------- team ---------- */
  app.get("/members", guarded(async (_c, a) => {
    const rows = await q("select * from members where workspace_id = $1 order by created_at", [a.workspaceId]);
    return { data: await Promise.all(rows.map(async (r) => map.member(r, await namesFor(r.email as string)))), nextCursor: null };
  }));
  app.get("/members/:id", guarded(({ params }, a) => memberDto(params.id, a.workspaceId)));

  app.post(
    "/members",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ email: z.string().trim().toLowerCase().email("Invalid email."), role: z.enum(ROLES) }), body);
        if (v.role === "Owner") throw invalid("A workspace has one owner. Transfer ownership instead.");
        const [dup] = await q("select 1 from members where workspace_id = $1 and email = $2", [a.workspaceId, v.email]);
        if (dup) throw conflict("member.duplicate", "This email was already invited.");
        const [known] = await q<{ id: string; name: string }>("select id, name from users where email = $1", [v.email]);
        const id = newId();
        await q("insert into members (id, workspace_id, user_id, email, name, role, two_factor) values ($1,$2,$3,$4,$5,$6,'pending')", [
          id,
          a.workspaceId,
          known?.id ?? null,
          v.email,
          known?.name ?? v.email.split("@")[0],
          v.role,
        ]);
        return memberDto(id, a.workspaceId);
      },
      "Admin",
      "invite members",
    ),
  );

  app.patch(
    "/members/:id",
    guarded(
      async ({ params, body }, a) => {
        const m = await one("select * from members where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Member");
        const v = parse(z.object({ role: z.enum(ROLES).optional(), name: z.string().trim().min(1).optional(), twoFactor: z.enum(["on", "off", "pending"]).optional() }), body);
        if (m.role === "Owner" && v.role && v.role !== "Owner") throw conflict("member.owner", "The owner cannot be demoted. Transfer ownership first.");
        if (v.role === "Owner" && m.role !== "Owner") throw invalid("A workspace has one owner. Transfer ownership instead.");
        await q("update members set role = coalesce($2, role), name = coalesce($3, name), two_factor = coalesce($4, two_factor) where id = $1", [m.id, v.role ?? null, v.name ?? null, v.twoFactor ?? null]);
        return memberDto(m.id as string, a.workspaceId);
      },
      "Admin",
      "change members",
    ),
  );

  app.delete(
    "/members/:id",
    guarded(
      async ({ params }, a) => {
        const m = await one("select * from members where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Member");
        if (m.role === "Owner") throw conflict("member.owner", "The owner cannot be removed.");
        await q("delete from members where id = $1", [m.id]);
        return noContent();
      },
      "Admin",
      "remove members",
    ),
  );

  /* ---------- prefs ---------- */
  const prefsOf = async (userId: string): Promise<Prefs> => {
    const [r] = await q<{ data: Partial<Prefs> }>("select data from user_prefs where user_id = $1", [userId]);
    return { ...DEFAULT_PREFS, ...(r?.data ?? {}) };
  };
  app.get("/prefs", guarded((_c, a) => prefsOf(a.user.id)));
  app.patch("/prefs", guarded(async ({ body }, a) => {
    const keys = Object.keys(DEFAULT_PREFS) as (keyof Prefs)[];
    const v = parse(z.object(Object.fromEntries(keys.map((k) => [k, z.boolean().optional()]))), body);
    const next = { ...(await prefsOf(a.user.id)), ...v };
    await q("insert into user_prefs (user_id, data) values ($1,$2::jsonb) on conflict (user_id) do update set data = excluded.data", [a.user.id, json(next)]);
    return next;
  }));

  /* ---------- api keys ---------- */
  app.get("/api-keys", guarded(async (_c, a) => ({ data: (await q("select * from api_keys where workspace_id = $1 order by created_at", [a.workspaceId])).map(map.apiKey), nextCursor: null }), "Admin", "see API keys"));

  app.post(
    "/api-keys",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ name: z.string().trim().min(1, "Key name is required.") }), body);
        const secret = `booq_${randomBytes(24).toString("hex")}`;
        const id = newId();
        await q("insert into api_keys (id, workspace_id, name, prefix, hash) values ($1,$2,$3,$4,$5)", [id, a.workspaceId, v.name, secret.slice(0, 10), sha256(secret)]);
        // The secret is shown once. Only its hash is stored.
        return { ...map.apiKey(await one("select * from api_keys where id = $1", [id], "Key")), secret };
      },
      "Admin",
      "create API keys",
    ),
  );

  app.delete(
    "/api-keys/:id",
    guarded(
      async ({ params }, a) => {
        await one("select id from api_keys where id = $1 and workspace_id = $2", [params.id, a.workspaceId], "Key");
        await q("delete from api_keys where id = $1", [params.id]);
        return noContent();
      },
      "Admin",
      "delete API keys",
    ),
  );

  /* ---------- notifications ---------- */
  app.get("/notifications", guarded(async (_c, a) => ({
    data: (await q("select * from notifications where workspace_id = $1 order by at desc limit 100", [a.workspaceId])).map(map.notification),
    nextCursor: null,
  })));
  app.post("/notifications/read", guarded(async (_c, a) => {
    await q("update notifications set unread = false where workspace_id = $1", [a.workspaceId]);
    return { data: (await q("select * from notifications where workspace_id = $1 order by at desc limit 100", [a.workspaceId])).map(map.notification), nextCursor: null };
  }));
}
