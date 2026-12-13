import type { AnyElysia } from "elysia";
import { z } from "zod";
import { GROWTH_METRICS, GROWTH_RANGES, PLATFORMS, type Growth, type GrowthAccount, type GrowthChange, type GrowthMetric, type GrowthRange, type Platform } from "@booq/api-types";
import { invalid, notFound } from "../lib/errors.ts";
import { iso, newId, noContent, parse } from "../lib/http.ts";
import { guarded, q } from "./kit.ts";

const HOURS: Record<GrowthRange, number> = { "1h": 1, "24h": 24, "7d": 168, "30d": 720, "90d": 2160 };
const SPOKEN: Record<GrowthRange, string> = { "1h": "hour", "24h": "24 hours", "7d": "7 days", "30d": "30 days", "90d": "90 days" };
const MAX_POINTS = 60;

/** A platform written any way ("tiktok", "TikTok") becomes the name booq uses. */
const platform = z.string().trim().transform((v, ctx) => {
  const hit = PLATFORMS.find((p) => p.toLowerCase() === v.toLowerCase());
  if (!hit) ctx.addIssue({ code: "custom", message: `Platform must be one of ${PLATFORMS.join(", ")}.` });
  return hit as Platform;
});

const count = z.number().int().min(0).max(1e12);

const Reading = z
  .object({
    platform,
    handle: z.string().trim().min(1, "A reading needs the account's handle.").max(100).transform((h) => h.replace(/^@+/, "")),
    note: z.string().trim().max(300).default(""),
    /** When the number was read. Defaults to now. */
    at: z.string().datetime({ offset: true }).optional(),
    followers: count.optional(),
    following: count.optional(),
    posts: count.optional(),
    views: count.optional(),
    likes: count.optional(),
    comments: count.optional(),
    shares: count.optional(),
  })
  .refine((r) => GROWTH_METRICS.some((m) => r[m] !== undefined), { message: "A reading needs at least one number: followers, views, likes and so on." });

type Row = { platform: Platform; handle: string; at: string | Date } & Record<GrowthMetric, number | null>;

const COLS = GROWTH_METRICS.map((m) => `${m}::float8 as ${m}`).join(", ");

/** The change of one metric between its first and its last reading, or nothing when there is only one reading. */
function changeOf(points: { at: number; v: number }[]): GrowthChange | undefined {
  if (points.length < 2) return undefined;
  const a = points[0]!;
  const b = points[points.length - 1]!;
  const delta = b.v - a.v;
  const hours = (b.at - a.at) / 3_600_000;
  return {
    from: a.v,
    to: b.v,
    delta,
    pct: a.v > 0 ? Math.round((delta / a.v) * 10_000) / 100 : null,
    perDay: hours > 0 ? Math.round((delta / hours) * 24 * 10) / 10 : 0,
  };
}

/** Evenly spread points, always ending on the newest one. */
function thin<T>(xs: T[], max: number): T[] {
  if (xs.length <= max) return xs;
  const out: T[] = [];
  for (let i = 0; i < max - 1; i++) out.push(xs[Math.floor((i * (xs.length - 1)) / (max - 1))]!);
  out.push(xs[xs.length - 1]!);
  return out;
}

const signed = (n: number) => `${n > 0 ? "+" : ""}${Math.round(n).toLocaleString("en-US")}`;

/** Changes when a reading is added or removed, and once a minute so the range window moves on. */
const versionOf = (newest: string | null, n: number, now: Date) => `${newest ?? "none"}~${n}|${Math.floor(now.getTime() / 60_000)}`;

async function currentVersion(workspaceId: string): Promise<string> {
  const [v] = await q<{ m: string | Date | null; n: number }>("select max(at) as m, count(*)::int as n from account_metrics where workspace_id = $1", [workspaceId]);
  return versionOf(v?.m ? iso(v.m) : null, v?.n ?? 0, new Date());
}

export async function growthOf(workspaceId: string, range: GrowthRange, now = new Date()): Promise<Growth> {
  const from = new Date(now.getTime() - HOURS[range] * 3_600_000);
  const rows = await q<Row>(
    `select platform, handle, at, ${COLS} from account_metrics where workspace_id = $1 and at >= $2 and at <= $3 order by at asc limit 50000`,
    [workspaceId, from.toISOString(), now.toISOString()],
  );
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const k = `${r.platform}|${r.handle.toLowerCase()}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  const accounts: GrowthAccount[] = [...groups.values()].map((list) => {
    const last = list[list.length - 1]!;
    const latest: GrowthAccount["latest"] = {};
    const change: GrowthAccount["change"] = {};
    for (const m of GROWTH_METRICS) {
      const pts = list.filter((r) => r[m] !== null).map((r) => ({ at: new Date(iso(r.at)).getTime(), v: Number(r[m]) }));
      if (!pts.length) continue;
      latest[m] = pts[pts.length - 1]!.v;
      const c = changeOf(pts);
      if (c) change[m] = c;
    }
    const series = thin(list, MAX_POINTS).map((r) => ({
      at: iso(r.at),
      ...Object.fromEntries(GROWTH_METRICS.filter((m) => r[m] !== null).map((m) => [m, Number(r[m])])),
    }));
    return { platform: last.platform, handle: last.handle, latest, change, series, readings: list.length, firstAt: iso(list[0]!.at), lastAt: iso(last.at) };
  });
  // The account with the most followers first, then by the newest reading.
  accounts.sort((a, b) => (b.latest.followers ?? -1) - (a.latest.followers ?? -1) || b.lastAt.localeCompare(a.lastAt));

  const totals: Growth["totals"] = {};
  for (const m of GROWTH_METRICS) {
    const have = accounts.filter((a) => a.latest[m] !== undefined);
    if (!have.length) continue;
    const moved = have.filter((a) => a.change[m]);
    totals[m] = { value: have.reduce((n, a) => n + a.latest[m]!, 0), delta: moved.length ? moved.reduce((n, a) => n + a.change[m]!.delta, 0) : null };
  }

  const insights: string[] = [];
  const grown = accounts.filter((a) => a.change.followers);
  const up = [...grown].sort((a, b) => b.change.followers!.delta - a.change.followers!.delta)[0];
  if (up && up.change.followers!.delta > 0) {
    const c = up.change.followers!;
    insights.push(`${up.handle} on ${up.platform} gained ${signed(c.delta)} followers in the last ${SPOKEN[range]}${c.pct !== null ? ` (${signed(c.pct)}%)` : ""}, about ${signed(c.perDay)} a day.`);
  }
  const down = [...grown].sort((a, b) => a.change.followers!.delta - b.change.followers!.delta)[0];
  if (down && down.change.followers!.delta < 0) insights.push(`${down.handle} on ${down.platform} lost ${Math.abs(down.change.followers!.delta).toLocaleString("en-US")} followers in the last ${SPOKEN[range]}.`);
  const still = grown.filter((a) => a.change.followers!.delta === 0);
  if (still.length) insights.push(`Followers did not move for ${still.map((a) => `${a.handle} (${a.platform})`).join(", ")} in the last ${SPOKEN[range]}.`);
  for (const a of accounts) {
    const hours = (now.getTime() - new Date(a.lastAt).getTime()) / 3_600_000;
    if (hours >= 24) insights.push(`No new reading for ${a.handle} on ${a.platform} in ${Math.floor(hours)} hours.`);
  }

  const [v] = await q<{ m: string | Date | null; n: number }>("select max(at) as m, count(*)::int as n from account_metrics where workspace_id = $1", [workspaceId]);
  const updatedAt = v?.m ? iso(v.m) : null;
  return {
    range,
    version: versionOf(updatedAt, v?.n ?? 0, now),
    updatedAt,
    totals,
    insights: insights.slice(0, 6),
    accounts,
  };
}

export function growthRoutes(app: AnyElysia) {
  app.post(
    "/metrics",
    guarded(
      async ({ body }, a) => {
        const v = parse(z.object({ readings: z.array(Reading).min(1).max(200) }), body);
        const now = Date.now();
        for (const r of v.readings) {
          if (r.at && new Date(r.at).getTime() > now + 5 * 60_000) throw invalid(`The reading for ${r.handle} is dated in the future.`);
        }
        for (const r of v.readings) {
          await q(
            `insert into account_metrics (id, workspace_id, platform, handle, note, at, ${GROWTH_METRICS.join(", ")}) values ($1,$2,$3,$4,$5,$6,${GROWTH_METRICS.map((_, i) => `$${i + 7}`).join(",")})`,
            [newId(), a.workspaceId, r.platform, r.handle, r.note, r.at ? new Date(r.at).toISOString() : new Date().toISOString(), ...GROWTH_METRICS.map((m) => r[m] ?? null)],
          );
        }
        return { saved: v.readings.length, accounts: new Set(v.readings.map((r) => `${r.platform}|${r.handle.toLowerCase()}`)).size };
      },
      "Editor",
      "record account numbers",
    ),
  );

  /**
   * Growth worked out from the readings. With `since` set to the last version seen, an unchanged answer is tiny.
   * With `wait` as well, the answer is held back until something new arrives (or the seconds run out), so a page
   * hears about a new reading at once without asking every few seconds.
   */
  app.get(
    "/growth",
    guarded(async ({ query, request }, a) => {
      const v = parse(z.object({ range: z.enum(GROWTH_RANGES).default("7d"), since: z.string().optional(), wait: z.coerce.number().min(0).max(25).default(0) }), query);
      if (v.since && v.wait > 0) {
        const until = Date.now() + v.wait * 1000;
        while (Date.now() < until && !request.signal?.aborted && (await currentVersion(a.workspaceId)) === v.since) {
          await Bun.sleep(Math.max(0, Math.min(1000, until - Date.now())));
        }
      }
      const g = await growthOf(a.workspaceId, v.range);
      if (v.since && v.since === g.version) return { unchanged: true as const, version: g.version };
      return g;
    }),
  );

  app.delete(
    "/growth/accounts",
    guarded(
      async ({ query }, a) => {
        const v = parse(z.object({ platform, handle: z.string().trim().min(1).transform((h) => h.replace(/^@+/, "")) }), query);
        const gone = await q<{ id: string }>("delete from account_metrics where workspace_id = $1 and platform = $2 and lower(handle) = lower($3) returning id", [a.workspaceId, v.platform, v.handle]);
        if (!gone.length) throw notFound("Account readings");
        return noContent();
      },
      "Admin",
      "remove an account's readings",
    ),
  );
}
