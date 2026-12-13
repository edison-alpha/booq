import type { AnyElysia } from "elysia";
import { z } from "zod";
import { env } from "../lib/env.ts";
import { invalid, notFound } from "../lib/errors.ts";
import { dropCalendarEvent, linkUrl, listGoogleEvents, syncCalendar } from "../lib/google.ts";
import { noContent, parse } from "../lib/http.ts";
import { publicFileUrl, syncSocialAccounts, validSignature } from "../lib/publish.ts";
import { fileResponse, validKey } from "../lib/storage.ts";
import { guarded, ownShort, q } from "./kit.ts";

export { dropCalendarEvent };

export function connectRoutes(app: AnyElysia) {
  /** Starts a Google link (YouTube channel or calendar). The page opens the returned URL. */
  app.post(
    "/connect/google",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ kind: z.enum(["youtube", "calendar"]), app: z.string().optional() }), body);
        const back = v.app && env().appOrigins.includes(v.app) ? v.app : env().appOrigin;
        return { url: await linkUrl(v.kind, a.workspaceId, a.user.id, back) };
      },
      "Admin",
      "connect Google",
    ),
  );

  /** What is already in the connected Google Calendar in a date range, so the team sees clashes before scheduling. */
  app.get(
    "/calendar/google",
    guarded(async ({ query }, a) => {
      const v = parse(z.object({ from: z.coerce.date(), to: z.coerce.date() }), query);
      if (v.to.getTime() - v.from.getTime() > 62 * 86_400_000) throw invalid("Ask for at most two months at a time.");
      return listGoogleEvents(a.workspaceId, v.from, v.to);
    }),
  );

  app.post(
    "/calendar/sync",
    guarded(async (_c, a) => syncCalendar(a.workspaceId), "Editor", "sync the calendar"),
  );

  /** Reads the accounts linked in the publishing service and adds them here. */
  app.post(
    "/social/sync",
    guarded(async (_c, a) => ({ accounts: await syncSocialAccounts(a.workspaceId) }), "Admin", "sync social accounts"),
  );

  /** The finished video that gets posted for a short. It is an asset the team uploaded in Assets. */
  app.put(
    "/shorts/:id/video",
    guarded(
      async ({ params, body }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        const v = parse(z.object({ assetId: z.string() }), body);
        const [asset] = await q<{ id: string; kind: string; storage_key: string | null }>("select id, kind, storage_key from assets where id = $1 and workspace_id = $2", [v.assetId, a.workspaceId]);
        if (!asset) throw notFound("Asset");
        if (asset.kind !== "Video" || !asset.storage_key) throw invalid("Pick an uploaded video file.");
        await q("delete from asset_usages where short_id = $1 and role = 'final'", [s.id]);
        await q("insert into asset_usages (asset_id, short_id, role) values ($1,$2,'final')", [asset.id, s.id]);
        return { assetId: asset.id };
      },
      "Editor",
      "attach a video",
    ),
  );

  app.get(
    "/shorts/:id/video",
    guarded(async ({ params }, a) => {
      const s = await ownShort(params.id, a.workspaceId);
      const [r] = await q<{ asset_id: string; name: string; storage_key: string | null }>(
        "select a.id as asset_id, a.name, a.storage_key from asset_usages u join assets a on a.id = u.asset_id where u.short_id = $1 and u.role = 'final'",
        [s.id],
      );
      return { assetId: r?.asset_id ?? null, name: r?.name ?? null, url: r?.storage_key ? publicFileUrl(r.storage_key) : null };
    }),
  );

  app.delete(
    "/shorts/:id/video",
    guarded(
      async ({ params }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        await q("delete from asset_usages where short_id = $1 and role = 'final'", [s.id]);
        return noContent();
      },
      "Editor",
      "detach a video",
    ),
  );

  /** A short-lived link to download one stored file. */
  app.get(
    "/assets/:id/link",
    guarded(async ({ params, query }, a) => {
      const [r] = await q<{ name: string; storage_key: string | null }>("select name, storage_key from assets where id = $1 and workspace_id = $2", [params.id, a.workspaceId]);
      if (!r) throw notFound("Asset");
      if (!r.storage_key) throw invalid("This asset has no stored file to download.");
      const url = publicFileUrl(r.storage_key, query?.play === "1" ? 3600 : 300);
      return { name: r.name, url: query?.download === "1" ? `${url}&dl=${encodeURIComponent(r.name)}` : url };
    }),
  );

  /** A short-lived signed link, so the publishing service can download the video. */
  app.get("/public/files/:key", ({ params, request }: any) => {
    const u = new URL(request.url);
    if (!validKey(params.key) || !validSignature(params.key, u.searchParams.get("e"), u.searchParams.get("s"))) return new Response(null, { status: 404 });
    return fileResponse(params.key, request, u.searchParams.get("dl"));
  });
}
