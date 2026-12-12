import type { Account, Platform } from "@/lib/api/types";
import { col, conflict, fail, minutesAgo, nextSeq, nowIso, route, seed } from "./core";

type A = [
  id: string,
  platform: Platform,
  handle: string,
  status: Account["status"],
  followers: number,
  delta: string,
  syncMin: number,
  views: number,
  eng: number,
];

const ACCOUNTS: A[] = [
  ["A-1", "TikTok", "@biastudio.id", "Connected", 182000, "+2.4K", 40, 528000, 8.8],
  ["A-2", "Instagram", "@biastudio", "Connected", 96400, "+1.1K", 45, 1210000, 7.4],
  ["A-3", "YouTube", "Bia Studio", "Connected", 41200, "+380", 60, 742000, 5.9],
  ["A-4", "Facebook", "Bia Studio Page", "Connected", 28900, "+92", 1200, 96000, 3.1],
  ["A-5", "Threads", "@biastudio", "Limited", 12300, "+210", 45, 21000, 2.4],
  ["A-6", "X", "@biastudio", "Expired", 8412, "n/a", 4300, 38000, 1.8],
];

seed(() => ({
  accounts: ACCOUNTS.map(
    ([
      id,
      platform,
      handle,
      status,
      followers,
      followersDelta,
      sync,
      views30d,
      engagement,
    ]): Account => ({
      id,
      platform,
      handle,
      status,
      followers,
      followersDelta,
      lastSync: minutesAgo(sync),
      views30d,
      engagement,
    }),
  ),
}));

route("GET", "/accounts", () => ({ data: col<Account>("accounts"), nextCursor: null }));

route("GET", "/accounts/:id", ({ params }) => {
  const a = col<Account>("accounts").find((x) => x.id === params.id);
  if (!a) throw fail(404, "not_found", "Account not found.");
  return a;
});

route("POST", "/accounts/:id/reconnect", ({ params }) => {
  const a = col<Account>("accounts").find((x) => x.id === params.id);
  if (!a) throw fail(404, "not_found", "Account not found.");
  Object.assign(a, { status: "Connected", lastSync: nowIso() });
  return a;
});

route("POST", "/accounts", ({ body }) => {
  const { platform, handle } = body as { platform: Platform; handle: string };
  if (!handle?.trim()) throw fail(400, "input.invalid", "A handle is required.");
  const list = col<Account>("accounts");
  if (list.some((a) => a.platform === platform && a.handle === handle.trim()))
    throw conflict("account.duplicate", "This account is already connected.");
  const a: Account = {
    id: `A-${nextSeq("account")}`,
    platform,
    handle: handle.trim(),
    status: "Connected",
    followers: 0,
    followersDelta: "+0",
    lastSync: nowIso(),
    views30d: 0,
    engagement: 0,
  };
  list.push(a);
  return a;
});

route("DELETE", "/accounts/:id", ({ params }) => {
  const list = col<Account>("accounts");
  const i = list.findIndex((x) => x.id === params.id);
  if (i < 0) throw fail(404, "not_found", "Account not found.");
  list.splice(i, 1);
  return undefined;
});
