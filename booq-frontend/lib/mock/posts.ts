import type {
  Account,
  CreatePostsInput,
  Platform,
  Post,
  PostStatus,
  Short,
  UpdatePostInput,
} from "@/lib/api/types";
import { col, conflict, daysFromNow, fail, nextSeq, page, route, seed } from "./core";

type P = [
  day: number,
  time: string,
  platform: Platform,
  title: string,
  status: PostStatus,
  shortId?: string,
  note?: string,
];

/** Day offsets are relative to today, so the calendar always has a past, a present and a future. */
const POSTS: P[] = [
  [-9, "12:30", "Instagram", "Hamster wheel test", "published", "S-124"],
  [-8, "19:00", "TikTok", "Snake shed: what's normal", "published", "S-121"],
  [-8, "19:30", "YouTube", "Snake shed: what's normal", "published", "S-121"],
  [-7, "08:00", "Threads", "Parakeet bath time", "published", "S-122"],
  [-6, "18:00", "TikTok", "Why cats knock things over", "published", "S-123"],
  [-6, "18:15", "Facebook", "Why cats knock things over", "published", "S-123"],
  [-4, "10:00", "Instagram", "Betta tank thumbnails", "published", "S-125"],
  [-3, "19:00", "TikTok", "Budgie toys", "published", "S-126"],
  [-2, "09:00", "X", "Gecko poll", "failed", undefined, "Sign-in expired"],
  [-2, "12:30", "Instagram", "Fish food myths", "published"],
  [-1, "10:00", "Threads", "Parakeet bath, part 2", "published"],
  [-1, "17:00", "YouTube", "Gecko tank upgrade", "failed", "S-112", "Upload stopped at 64%"],
  [-1, "19:00", "TikTok", "Why cats knock things", "published"],
  [0, "11:00", "Instagram", "Corn snake lid tip", "published", "S-118", "18.2K views so far"],
  [0, "18:00", "TikTok", "3 signs your cat is stressed", "needs_approval", "S-115"],
  [0, "19:00", "Threads", "Corn snake lid tip", "scheduled", "S-118"],
  [0, "19:00", "X", "Corn snake lid tip", "scheduled", "S-118"],
  [0, "20:30", "YouTube", "Filming pets for Shorts: 5 tips", "needs_approval", "S-113"],
  [1, "12:30", "TikTok", "Cat bed: before and after", "scheduled", "S-119"],
  [1, "12:30", "Instagram", "Cat bed: before and after", "scheduled", "S-119"],
  [1, "19:00", "Instagram", "Betta tank in 45 seconds", "needs_approval", "S-114"],
  [2, "18:00", "Facebook", "Feeding chart for hamsters", "scheduled", "S-120"],
  [2, "18:00", "YouTube", "Feeding chart for hamsters", "scheduled", "S-120"],
  [3, "11:00", "TikTok", "Rabbit hay first", "scheduled"],
  [3, "15:00", "Instagram", "Weekly recap", "scheduled"],
  [5, "19:00", "TikTok", "Gecko happy signs", "scheduled"],
  [7, "12:00", "Instagram", "Corn snake: the perfect home", "scheduled", "S-108"],
  [7, "12:00", "YouTube", "Corn snake: the perfect home", "scheduled", "S-108"],
  [9, "09:00", "Threads", "Weekly recap", "scheduled"],
  [12, "19:00", "TikTok", "Holiday pet safety", "scheduled"],
  [14, "10:00", "Instagram", "Pets in holiday photos", "scheduled"],
];

seed(() => ({
  posts: POSTS.map(([day, time, platform, title, status, shortId, note], i): Post => {
    const [h, m] = time.split(":").map(Number);
    return {
      id: `P-${i + 1}`,
      shortId: shortId ?? null,
      platform,
      title,
      scheduledAt: daysFromNow(day, h, m),
      status,
      note: note ?? "",
    };
  }),
}));

route("GET", "/posts", ({ query }) => {
  const from = query.get("from");
  const to = query.get("to");
  const platform = query.get("platform")?.split(",");
  const items = col<Post>("posts")
    .filter(
      (p) =>
        (!from || p.scheduledAt >= from) &&
        (!to || p.scheduledAt <= to) &&
        (!platform || platform.includes(p.platform)),
    )
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  return page(items, new URLSearchParams({ limit: "200" }));
});

export const postsForShort = (shortId: string) =>
  col<Post>("posts").filter((p) => p.shortId === shortId);

route("PATCH", "/posts/:id", ({ params, body }) => {
  const p = col<Post>("posts").find((x) => x.id === params.id);
  if (!p) throw fail(404, "not_found", "Post not found.");
  const patch = body as UpdatePostInput;
  if (p.status === "published")
    throw conflict("post.immutable", "Published posts cannot be changed.");
  if (patch.scheduledAt && new Date(patch.scheduledAt).getTime() < Date.now() - 60_000)
    throw conflict("post.in_past", "The schedule cannot be in the past.");
  Object.assign(p, patch);
  if (patch.scheduledAt && p.status === "failed") p.status = "scheduled";
  return p;
});

route("POST", "/posts/:id/approve", ({ params }) => {
  const p = col<Post>("posts").find((x) => x.id === params.id);
  if (!p) throw fail(404, "not_found", "Post not found.");
  if (p.status !== "needs_approval")
    throw conflict("post.invalid_transition", "This post is not waiting for approval.");
  p.status = "scheduled";
  return p;
});

route("POST", "/posts/:id/retry", ({ params }) => {
  const p = col<Post>("posts").find((x) => x.id === params.id);
  if (!p) throw fail(404, "not_found", "Post not found.");
  if (p.status !== "failed")
    throw conflict("post.invalid_transition", "Only failed posts can be retried.");
  const acc = col<Account>("accounts").find((a) => a.platform === p.platform);
  if (acc?.status === "Expired")
    throw conflict(
      "account.expired",
      `Sign-in ${p.platform} has expired. Reconnect it in Accounts.`,
    );
  Object.assign(p, {
    status: "scheduled",
    note: "",
    scheduledAt: daysFromNow(0, new Date().getHours() + 1, 0),
  });
  return p;
});

route("DELETE", "/posts/:id", ({ params }) => {
  const list = col<Post>("posts");
  const i = list.findIndex((x) => x.id === params.id);
  if (i < 0) throw fail(404, "not_found", "Post not found.");
  if (list[i].status === "published")
    throw conflict("post.immutable", "Published posts cannot be deleted.");
  list.splice(i, 1);
  return undefined;
});

route("POST", "/posts", ({ body }) => {
  const input = body as CreatePostsInput;
  const short = col<Short>("shorts").find((s) => s.id === input.shortId);
  if (!short) throw fail(404, "not_found", "Short not found.");
  const accounts = input.accountIds
    .map((id) => col<Account>("accounts").find((a) => a.id === id))
    .filter((a): a is Account => !!a);
  if (!accounts.length) throw fail(400, "input.invalid", "Pick at least one account.");
  const expired = accounts.find((a) => a.status === "Expired");
  if (expired)
    throw conflict(
      "account.expired",
      `Sign-in ${expired.platform} has expired. Reconnect it first.`,
    );
  if (accounts.some((a) => a.platform === "YouTube") && !input.youtubeTitle?.trim())
    throw fail(400, "input.invalid", "YouTube needs a title.");
  const at =
    input.when === "now"
      ? new Date().toISOString()
      : input.when === "queue"
        ? daysFromNow(1, 19, 0)
        : input.scheduledAt;
  if (!at) throw fail(400, "input.invalid", "Pick a date and time.");
  const created = accounts.map((a): Post => ({
    id: `P-${nextSeq("post")}`,
    shortId: short.id,
    platform: a.platform as Platform,
    title: short.title,
    scheduledAt: at,
    status: input.when === "now" ? "published" : "scheduled",
    note: "",
  }));
  col<Post>("posts").push(...created);
  if (short.stage === "Ready to post") short.stage = "Scheduled";
  return { data: created, nextCursor: null };
});

const TAGS: Record<string, string[]> = {
  "Reptile room": ["#cornsnake", "#reptiletok", "#petcare"],
  "Cat corner": ["#cats", "#catcare", "#petcare"],
};

route("POST", "/ai/caption", ({ body }) => {
  const { title, platform, series } = body as {
    title: string;
    platform: Platform;
    series?: string | null;
  };
  const tags = (TAGS[series ?? ""] ?? ["#petcare", "#pettips"])
    .slice(0, platform === "X" ? 1 : 3)
    .join(" ");
  const hook =
    platform === "YouTube"
      ? `${title}. Tonton sampai habis.`
      : `${title}? This is what owners often miss.`;
  return {
    caption:
      platform === "X"
        ? `${hook} ${tags}`
        : `${hook}\n\nSave it for later and follow for part two.\n\n${tags}`,
  };
});
