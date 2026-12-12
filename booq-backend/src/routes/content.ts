import type { AnyElysia } from "elysia";
import { z } from "zod";
import type { Analytics, ChannelReport, Range } from "@booq/api-types";
import { ASSET_KINDS, INBOX_TAGS, PLATFORMS, RANGES } from "@booq/api-types";
import { claudeReady } from "../lib/ai/claude.ts";
import { triage } from "../lib/ai/tasks.ts";
import { conflict, invalid, notFound } from "../lib/errors.ts";
import { newId, noContent, parse } from "../lib/http.ts";
import * as map from "../lib/map.ts";
import { fileResponse, mimeOf, saveFile, sizeLabel, validKey } from "../lib/storage.ts";
import { guarded, one, q, workspaceOf } from "./kit.ts";
import { notConfigured } from "../lib/ai/claude.ts";

const EXT_KIND: Record<string, (typeof ASSET_KINDS)[number]> = {
  mp4: "Video", mov: "Video", webm: "Video", mp3: "Audio", wav: "Audio", m4a: "Audio",
  png: "Image", jpg: "Image", jpeg: "Image", webp: "Image", glb: "3D set", gltf: "3D set", blend: "3D set",
};

const DAY = 86_400_000;
const DAYS: Record<Range, number> = { "7d": 7, "30d": 30, "90d": 90, year: 365 };

async function analytics(workspaceId: string, range: Range): Promise<Analytics> {
  const days = DAYS[range];
  const since = new Date(Date.now() - days * DAY).toISOString();
  const accounts = await q("select * from accounts where workspace_id = $1 order by created_at", [workspaceId]);
  const [pub] = await q<{ n: number }>("select count(*)::int as n from posts where workspace_id = $1 and status = 'published' and scheduled_at >= $2", [workspaceId, since]);
  const perShort = await q(
    `select s.id, s.title, s.platforms, s.views, s.engagement, s.comment_count, s.series
       from shorts s where s.workspace_id = $1 and s.deleted_at is null and s.stage = 'Published' order by coalesce(s.views, 0) desc`,
    [workspaceId],
  );
  const views30 = accounts.reduce((n, a) => n + (a.views_30d as number), 0);
  const followers = accounts.reduce((n, a) => n + (a.followers as number), 0);
  const eng = accounts.length ? accounts.reduce((n, a) => n + (a.engagement as number), 0) / accounts.length : 0;

  // One bucket per day for short ranges, per month for the year view. Views per day are not collected yet, so they stay zero.
  const buckets = range === "year" ? 12 : Math.min(days, 12);
  const step = range === "year" ? 30 * DAY : (days * DAY) / buckets;
  const fmt = new Intl.DateTimeFormat("en", range === "year" ? { month: "short" } : { month: "short", day: "numeric" });
  const viewsSeries = Array.from({ length: buckets }, (_, i) => ({
    label: fmt.format(new Date(Date.now() - (buckets - 1 - i) * step)),
    Bia: 0,
    Bay: 0,
    Lab: 0,
  }));

  const bySeries = new Map<string, { shorts: number; views: number }>();
  for (const s of perShort) {
    const k = (s.series as string | null) ?? "No series";
    const cur = bySeries.get(k) ?? { shorts: 0, views: 0 };
    bySeries.set(k, { shorts: cur.shorts + 1, views: cur.views + ((s.views as number | null) ?? 0) });
  }

  return {
    range,
    kpis: {
      views: views30,
      viewsDelta: "-",
      followers,
      followersDelta: "-",
      engagement: Math.round(eng * 10) / 10,
      engagementDelta: "-",
      published: pub?.n ?? 0,
      publishedDelta: "-",
    },
    viewsSeries,
    goal: { target: 0, current: views30, daysLeft: 0 },
    funnel: [],
    retention: [],
    heatmap: Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0)),
    topShorts: perShort.slice(0, 10).map((s) => ({
      id: s.id as string,
      title: s.title as string,
      platforms: (s.platforms as never[]) ?? [],
      views: (s.views as number | null) ?? 0,
      engagement: (s.engagement as number | null) ?? 0,
      comments: (s.comment_count as number) ?? 0,
    })),
    series: [...bySeries].map(([name, v]) => ({ name, ...v })),
    hookHold: [],
    audience: { countries: [], ages: [] },
    accounts: accounts.map((a) => ({
      id: a.id as string,
      platform: a.platform as never,
      handle: a.handle as string,
      followers: a.followers as number,
      views: a.views_30d as number,
      engagement: a.engagement as number,
      delta: a.followers_delta as string,
    })),
  };
}

export function contentRoutes(app: AnyElysia) {
  /* ---------- inbox ---------- */
  const ownMsg = (id: string, workspaceId: string) => one("select * from inbox_messages where id = $1 and workspace_id = $2", [id, workspaceId], "Message");

  app.get("/inbox", guarded(async (_c, a) => ({ data: (await q("select * from inbox_messages where workspace_id = $1 order by at desc limit 500", [a.workspaceId])).map(map.inbox), nextCursor: null })));

  app.post(
    "/inbox/:id/reply",
    guarded(
      async ({ params, body }, a) => {
        const m = await ownMsg(params.id, a.workspaceId);
        const v = parse(z.object({ text: z.string().trim().min(1, "The reply is empty.") }), body);
        if (m.tag === "Needs a human" && v.text === m.suggested_reply) throw conflict("inbox.needs_human", "This message needs your own answer. Edit the reply before sending.");
        // The reply is stored with the message. Nothing is sent to the platform yet.
        await q("update inbox_messages set reply = $2, done = true, unread = false where id = $1", [m.id, v.text]);
        return map.inbox(await ownMsg(m.id as string, a.workspaceId));
      },
      "Editor",
      "reply to messages",
    ),
  );

  app.post(
    "/inbox/:id/state",
    guarded(async ({ params, body }, a) => {
      const m = await ownMsg(params.id, a.workspaceId);
      const v = parse(z.object({ unread: z.boolean().optional(), done: z.boolean().optional(), tag: z.enum(INBOX_TAGS).optional() }), body);
      await q("update inbox_messages set unread = coalesce($2, unread), done = coalesce($3, done), tag = coalesce($4, tag) where id = $1", [m.id, v.unread ?? null, v.done ?? null, v.tag ?? null]);
      return map.inbox(await ownMsg(m.id as string, a.workspaceId));
    }),
  );

  const Ingest = z.object({
    messages: z
      .array(
        z.object({
          externalId: z.string().min(1),
          username: z.string().min(1),
          platform: z.enum(PLATFORMS),
          kind: z.enum(["Comment", "DM"]).default("Comment"),
          text: z.string().min(1),
          onShort: z.string().nullish(),
          at: z.string().optional(),
        }),
      )
      .min(1)
      .max(100),
  });

  // Platform connectors do not exist yet, so messages arrive here, from a script or an API key client.
  app.post(
    "/inbox/ingest",
    guarded(
      async ({ body }, a) => {
        const v = parse(Ingest, body);
        const ws = await workspaceOf(a.workspaceId);
        const out = [];
        for (const m of v.messages) {
          const [dup] = await q("select 1 from inbox_messages where workspace_id = $1 and platform = $2 and external_id = $3", [a.workspaceId, m.platform, m.externalId]);
          if (dup) continue;
          let tag: (typeof INBOX_TAGS)[number] = "Needs a human";
          let suggested = "";
          if (claudeReady()) {
            const t = await triage({ workspaceId: a.workspaceId }, { text: m.text, platform: m.platform, brandVoice: ws.brand_voice });
            tag = t.tag;
            suggested = t.suggestedReply;
          }
          const id = newId();
          await q(
            "insert into inbox_messages (id, workspace_id, username, platform, kind, tag, text, at, on_short, suggested_reply, external_id) values ($1,$2,$3,$4,$5,$6,$7,coalesce($8::timestamptz, now()),$9,$10,$11)",
            [id, a.workspaceId, m.username, m.platform, m.kind, tag, m.text, m.at ?? null, m.onShort ?? null, suggested, m.externalId],
          );
          out.push(map.inbox(await ownMsg(id, a.workspaceId)));
        }
        return { data: out, nextCursor: null };
      },
      "Editor",
      "ingest messages",
    ),
  );

  /* ---------- research channels ---------- */
  const ownChannel = (id: string, workspaceId: string) => one("select * from channels where id = $1 and workspace_id = $2", [id, workspaceId], "Channel");

  app.get("/channels", guarded(async (_c, a) => ({ data: (await q("select * from channels where workspace_id = $1 order by created_at desc", [a.workspaceId])).map(map.channel), nextCursor: null })));

  app.post(
    "/channels",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ handle: z.string().trim().min(1, "A handle is required."), platform: z.enum(PLATFORMS) }), body);
        const [dup] = await q("select 1 from channels where workspace_id = $1 and handle = $2", [a.workspaceId, v.handle]);
        if (dup) throw conflict("channel.duplicate", "This channel already exists.");
        const id = newId();
        await q("insert into channels (id, workspace_id, handle, platform) values ($1,$2,$3,$4)", [id, a.workspaceId, v.handle, v.platform]);
        return map.channel(await ownChannel(id, a.workspaceId));
      },
      "Editor",
      "add channels",
    ),
  );

  app.get("/channels/:id", guarded(async ({ params }, a) => {
    const r = await ownChannel(params.id, a.workspaceId);
    const rep = (r.report ?? {}) as Partial<ChannelReport>;
    const out: ChannelReport = {
      ...map.channel(r),
      topPosts: rep.topPosts ?? [],
      patterns: rep.patterns ?? [],
      bestTimes: rep.bestTimes ?? [],
      ideas: rep.ideas ?? [],
    };
    return out;
  }));

  app.post(
    "/channels/:id/refresh",
    guarded(
      async ({ params }, a) => {
        const c = await ownChannel(params.id, a.workspaceId);
        if (c.status === "Private") throw conflict("channel.private", "Private accounts cannot be analyzed.");
        // Reading another creator's posts needs a data provider, and none is connected yet.
        throw notConfigured("Channel research", "Connect a social data provider first. Until then channels are only saved, not analyzed.");
      },
      "Editor",
      "refresh channels",
    ),
  );

  app.delete(
    "/channels/:id",
    guarded(
      async ({ params }, a) => {
        const c = await ownChannel(params.id, a.workspaceId);
        await q("delete from channels where id = $1", [c.id]);
        return noContent();
      },
      "Editor",
      "remove channels",
    ),
  );

  /* ---------- assets ---------- */
  const assetOf = async (id: string, workspaceId: string) => {
    const [r] = await q(`select ${map.ASSET_COLS} from assets a where a.id = $1 and a.workspace_id = $2`, [id, workspaceId]);
    if (!r) throw notFound("Asset");
    return r;
  };

  app.get("/assets", guarded(async (_c, a) => ({ data: (await q(`select ${map.ASSET_COLS} from assets a where a.workspace_id = $1 order by a.created_at desc limit 500`, [a.workspaceId])).map(map.asset), nextCursor: null })));
  app.get("/assets/:id", guarded(async ({ params }, a) => map.asset(await assetOf(params.id, a.workspaceId))));

  app.post(
    "/assets",
    guarded(
      async ({ body }, a) => {
        const id = newId();
        const file = body && typeof body === "object" ? (body as { file?: unknown }).file : undefined;
        if (file instanceof File) {
          const ext = (file.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
          if (file.size > 200 * 1024 * 1024) throw invalid("Files can be up to 200 MB.");
          const saved = await saveFile(await file.arrayBuffer(), ext);
          const folder = String((body as { folder?: string }).folder ?? "") || "Raw footage";
          await q(
            "insert into assets (id, workspace_id, name, kind, size_label, meta, folder, storage_key, mime, size_bytes, created_by) values ($1,$2,$3,$4,$5,'Uploaded just now',$6,$7,$8,$9,$10)",
            [id, a.workspaceId, file.name, EXT_KIND[ext] ?? "Brand", sizeLabel(saved.size), folder, saved.key, file.type || mimeOf(ext), saved.size, a.user.id],
          );
        } else {
          const v = parse(
            z.object({ name: z.string().trim().min(1, "File name is required."), kind: z.enum(ASSET_KINDS), size: z.string().default(""), folder: z.string().optional() }),
            body,
          );
          await q("insert into assets (id, workspace_id, name, kind, size_label, meta, folder, created_by) values ($1,$2,$3,$4,$5,'Added just now',$6,$7)", [id, a.workspaceId, v.name, v.kind, v.size, v.folder || "Raw footage", a.user.id]);
        }
        return map.asset(await assetOf(id, a.workspaceId));
      },
      "Editor",
      "add assets",
    ),
  );

  app.patch(
    "/assets/:id",
    guarded(
      async ({ params, body }, a) => {
        const cur = await assetOf(params.id, a.workspaceId);
        const v = parse(z.object({ name: z.string().trim().min(1).optional(), folder: z.string().optional(), meta: z.string().optional(), kind: z.enum(ASSET_KINDS).optional() }), body);
        await q("update assets set name = coalesce($2, name), folder = coalesce($3, folder), meta = coalesce($4, meta), kind = coalesce($5, kind) where id = $1", [cur.id, v.name ?? null, v.folder ?? null, v.meta ?? null, v.kind ?? null]);
        return map.asset(await assetOf(cur.id as string, a.workspaceId));
      },
      "Editor",
      "edit assets",
    ),
  );

  app.delete(
    "/assets/:id",
    guarded(
      async ({ params }, a) => {
        const cur = await assetOf(params.id, a.workspaceId);
        const used = (cur.used_in as string[] | null) ?? [];
        if (used.length) throw conflict("asset.in_use", `Used by ${used.length} short(s). Detach it first before deleting.`);
        await q("delete from assets where id = $1", [cur.id]);
        return noContent();
      },
      "Editor",
      "delete assets",
    ),
  );

  app.get(
    "/files/:key",
    guarded(async ({ params, request }, a) => {
      if (!validKey(params.key)) throw notFound("File");
      const [r] = await q("select 1 from assets where storage_key = $1 and workspace_id = $2", [params.key, a.workspaceId]);
      if (!r) throw notFound("File");
      return fileResponse(params.key, request);
    }),
  );

  /* ---------- analytics ---------- */
  app.get("/analytics", guarded(async ({ query }, a) => {
    const range = (RANGES as readonly string[]).includes(query.range ?? "") ? (query.range as Range) : "30d";
    return analytics(a.workspaceId, range);
  }));
}

