import { withAi } from "../lib/ai/choice.ts";
import type { AnyElysia } from "elysia";
import { z } from "zod";
import { PLATFORMS, POST_STATUSES } from "@booq/api-types";
import { conflict, invalid } from "../lib/errors.ts";
import { newId, noContent, parse } from "../lib/http.ts";
import { writeCaption } from "../lib/ai/tasks.ts";
import { post as postDto, account as accountDto } from "../lib/map.ts";
import { env } from "../lib/env.ts";
import { syncSocialAccounts } from "../lib/publish.ts";
import { dropCalendarEvent } from "../lib/google.ts";
import { guarded, one, ownShort, q, workspaceOf } from "./kit.ts";

const ownPost = (id: string, workspaceId: string) => one("select * from posts where id = $1 and workspace_id = $2", [id, workspaceId], "Post");
const ownAccount = (id: string, workspaceId: string) => one("select * from accounts where id = $1 and workspace_id = $2", [id, workspaceId], "Account");

const CreatePosts = z.object({
  shortId: z.string(),
  accountIds: z.array(z.string()).min(1, "Pick at least one account."),
  captions: z.record(z.string(), z.string()).default({}),
  when: z.enum(["now", "schedule", "queue"]),
  scheduledAt: z.string().optional(),
  youtubeTitle: z.string().optional(),
  labelAi: z.boolean().default(false),
});

/** Next posting slot from the workspace's posting times, today if one is still ahead, otherwise tomorrow's first. */
function nextSlot(times: string[], timezoneOffsetMin = 0): string {
  const slots = (times.length ? times : ["19:00"]).map((t) => t.split(":").map(Number) as [number, number]).sort((a, b) => a[0] * 60 + a[1] - (b[0] * 60 + b[1]));
  const now = new Date();
  for (let day = 0; day < 2; day++) {
    for (const [h, m] of slots) {
      const d = new Date(now);
      d.setUTCDate(d.getUTCDate() + day);
      d.setUTCHours(h!, m! - timezoneOffsetMin, 0, 0);
      if (d.getTime() > now.getTime() + 60_000) return d.toISOString();
    }
  }
  return new Date(now.getTime() + 86_400_000).toISOString();
}

export function postsRoutes(app: AnyElysia) {
  app.get(
    "/posts",
    guarded(async ({ query }, a) => {
      const platforms = query.platform?.split(",").filter((p) => (PLATFORMS as readonly string[]).includes(p));
      const rows = await q(
        `select * from posts where workspace_id = $1
           and ($2::timestamptz is null or scheduled_at >= $2::timestamptz)
           and ($3::timestamptz is null or scheduled_at <= $3::timestamptz)
           and ($4::text[] is null or platform = any($4::text[]))
         order by scheduled_at limit 500`,
        [a.workspaceId, query.from ?? null, query.to ?? null, platforms?.length ? platforms : null],
      );
      return { data: rows.map(postDto), nextCursor: null };
    }),
  );

  app.post(
    "/posts",
    guarded(
      async ({ body }, a) => {
        const v = parse(CreatePosts, body);
        const short = await ownShort(v.shortId, a.workspaceId);
        const accounts = await q("select * from accounts where workspace_id = $1 and id = any($2::text[])", [a.workspaceId, v.accountIds]);
        if (!accounts.length) throw invalid("Pick at least one account.");
        const expired = accounts.find((x) => x.status === "Expired");
        if (expired) throw conflict("account.expired", `Sign-in for ${expired.platform} has expired. Reconnect it first.`);
        if (accounts.some((x) => x.platform === "YouTube") && !v.youtubeTitle?.trim()) throw invalid("YouTube needs a title.");
        let at: string;
        if (v.when === "now") at = new Date().toISOString();
        else if (v.when === "queue") {
          const ws = await q<{ posting_times: string[] }>("select posting_times from workspaces where id = $1", [a.workspaceId]);
          at = nextSlot(ws[0]?.posting_times ?? []);
        } else {
          if (!v.scheduledAt || Number.isNaN(Date.parse(v.scheduledAt))) throw invalid("Pick a date and time.");
          if (Date.parse(v.scheduledAt) < Date.now() - 60_000) throw conflict("post.in_past", "The schedule cannot be in the past.");
          at = new Date(v.scheduledAt).toISOString();
        }
        const created: unknown[] = [];
        for (const acc of accounts) {
          const id = newId();
          await q(
            `insert into posts (id, workspace_id, short_id, account_id, platform, title, scheduled_at, status, caption, youtube_title, label_ai)
             values ($1,$2,$3,$4,$5,$6,$7,'scheduled',$8,$9,$10)`,
            [id, a.workspaceId, short.id, acc.id, acc.platform, short.title, at, v.captions[acc.platform as string] ?? "", acc.platform === "YouTube" ? v.youtubeTitle : null, v.labelAi],
          );
          created.push(postDto(await one("select * from posts where id = $1", [id], "Post")));
        }
        if (short.stage === "Ready to post") await q("update shorts set stage = 'Scheduled', scheduled_at = $2, updated_at = now() where id = $1", [short.id, at]);
        return { data: created, nextCursor: null };
      },
      "Editor",
      "schedule posts",
    ),
  );

  app.patch(
    "/posts/:id",
    guarded(
      async ({ params, body }, a) => {
        const p = await ownPost(params.id, a.workspaceId);
        const v = parse(z.object({ scheduledAt: z.string().optional(), status: z.enum(POST_STATUSES).optional() }), body);
        if (p.status === "published") throw conflict("post.immutable", "Published posts cannot be changed.");
        if (v.scheduledAt && (Number.isNaN(Date.parse(v.scheduledAt)) || Date.parse(v.scheduledAt) < Date.now() - 60_000)) throw conflict("post.in_past", "The schedule cannot be in the past.");
        const status = v.status ?? (v.scheduledAt && p.status === "failed" ? "scheduled" : p.status);
        await q("update posts set scheduled_at = coalesce($2::timestamptz, scheduled_at), status = $3, note = case when $3 <> 'failed' then '' else note end where id = $1", [p.id, v.scheduledAt ?? null, status]);
        return postDto(await one("select * from posts where id = $1", [p.id], "Post"));
      },
      "Editor",
      "change posts",
    ),
  );

  app.post(
    "/posts/:id/approve",
    guarded(
      async ({ params }, a) => {
        const p = await ownPost(params.id, a.workspaceId);
        if (p.status !== "needs_approval") throw conflict("post.invalid_transition", "This post is not waiting for approval.");
        await q("update posts set status = 'scheduled' where id = $1", [p.id]);
        return postDto(await one("select * from posts where id = $1", [p.id], "Post"));
      },
      "Admin",
      "approve posts",
    ),
  );

  app.post(
    "/posts/:id/retry",
    guarded(
      async ({ params }, a) => {
        const p = await ownPost(params.id, a.workspaceId);
        if (p.status !== "failed") throw conflict("post.invalid_transition", "Only failed posts can be retried.");
        if (p.account_id) {
          const acc = await ownAccount(p.account_id as string, a.workspaceId);
          if (acc.status === "Expired") throw conflict("account.expired", `Sign-in for ${p.platform} has expired. Reconnect it in Accounts.`);
        }
        await q("update posts set status = 'scheduled', note = '', scheduled_at = now() where id = $1", [p.id]);
        return postDto(await one("select * from posts where id = $1", [p.id], "Post"));
      },
      "Editor",
      "retry posts",
    ),
  );

  app.delete(
    "/posts/:id",
    guarded(
      async ({ params }, a) => {
        const p = await ownPost(params.id, a.workspaceId);
        if (p.status === "published") throw conflict("post.immutable", "Published posts cannot be deleted.");
        await dropCalendarEvent(a.workspaceId, (p.gcal_event_id as string | null) ?? null);
        await q("delete from posts where id = $1", [p.id]);
        return noContent();
      },
      "Editor",
      "delete posts",
    ),
  );

  /* ---------- accounts ---------- */
  app.get("/accounts", guarded(async (_c, a) => ({ data: (await q("select * from accounts where workspace_id = $1 order by created_at", [a.workspaceId])).map(accountDto), nextCursor: null })));
  app.get("/accounts/:id", guarded(async ({ params }, a) => accountDto(await ownAccount(params.id, a.workspaceId))));

  app.post(
    "/accounts",
    guarded(
      async ({ body }, a) => {
        if (env().production) throw conflict("account.use_connect", "Accounts are added by connecting them: YouTube with Google, the others through the publishing hub in Integrations.");
        const v = parse(z.object({ platform: z.enum(PLATFORMS), handle: z.string().trim().min(1, "A handle is required.") }), body);
        const [dup] = await q("select 1 from accounts where workspace_id = $1 and platform = $2 and handle = $3", [a.workspaceId, v.platform, v.handle]);
        if (dup) throw conflict("account.duplicate", "This account is already connected.");
        const id = newId();
        await q("insert into accounts (id, workspace_id, platform, handle) values ($1,$2,$3,$4)", [id, a.workspaceId, v.platform, v.handle]);
        return accountDto(await ownAccount(id, a.workspaceId));
      },
      "Admin",
      "connect accounts",
    ),
  );

  app.post(
    "/accounts/:id/reconnect",
    guarded(
      async ({ params }, a) => {
        const acc = await ownAccount(params.id, a.workspaceId);
        if (acc.credential_ref === "google") throw conflict("account.use_connect", "Reconnect this channel with Google from Integrations, YouTube.");
        if (acc.credential_ref === "ayrshare") await syncSocialAccounts(a.workspaceId);
        else if (env().production) throw conflict("account.use_connect", "Connect this account again from Integrations.");
        else await q("update accounts set status = 'Connected', last_sync_at = now() where id = $1", [acc.id]);
        return accountDto(await ownAccount(acc.id as string, a.workspaceId));
      },
      "Admin",
      "reconnect accounts",
    ),
  );

  app.delete(
    "/accounts/:id",
    guarded(
      async ({ params }, a) => {
        const acc = await ownAccount(params.id, a.workspaceId);
        await q("delete from accounts where id = $1", [acc.id]);
        return noContent();
      },
      "Admin",
      "remove accounts",
    ),
  );

  /* ---------- caption ---------- */
  app.post(
    "/ai/caption",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ title: z.string().trim().min(1), platform: z.enum(PLATFORMS), series: z.string().nullish(), ai: z.string().optional() }), body);
        const ws = await workspaceOf(a.workspaceId);
        const caption = await withAi(v.ai, () => writeCaption({ workspaceId: a.workspaceId }, { title: v.title, platform: v.platform, series: v.series, brandVoice: ws.brand_voice, language: ws.language }));
        return { caption };
      },
      "Editor",
      "write captions",
    ),
  );
}
