import type {
  Account,
  AgentIdea,
  AgentMessage,
  AgentState,
  AgentTask,
  Analytics,
  Range,
  Short,
} from "@/lib/api/types";
import { col, fail, nextSeq, nowIso, route, seed, state, uid } from "./core";

const SCALE: Record<Range, number> = { "7d": 0.25, "30d": 1, "90d": 2.6, year: 9 };
const POINTS: Record<Range, number> = { "7d": 7, "30d": 12, "90d": 12, year: 12 };

/** Deterministic wave so charts look the same on every reload. */
const wave = (i: number, base: number, amp: number) =>
  Math.round(base + amp * Math.sin(i * 0.9) + i * (amp / 5));

route("GET", "/analytics", ({ query }) => {
  const range = (query.get("range") ?? "30d") as Range;
  const k = SCALE[range] ?? 1;
  const accounts = col<Account>("accounts");
  const shorts = col<Short>("shorts").filter((s) => s.stage === "Published");
  const views = Math.round(2_700_000 * k);
  const n = POINTS[range];
  const result: Analytics = {
    range,
    kpis: {
      views,
      viewsDelta: "+18%",
      followers: accounts.reduce((a, b) => a + b.followers, 0),
      followersDelta: "+4.2K",
      engagement: Number(
        (accounts.reduce((a, b) => a + b.engagement, 0) / Math.max(1, accounts.length)).toFixed(1),
      ),
      engagementDelta: "+0.6 pts",
      published: shorts.length + Math.round(12 * k),
      publishedDelta: "+5",
    },
    viewsSeries: Array.from({ length: n }, (_, i) => ({
      label:
        range === "7d"
          ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]
          : range === "year"
            ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][
                i
              ]
            : `M${i + 1}`,
      Bia: wave(i, 180, 30),
      Bay: wave(i, 60, 12),
      Lab: wave(i, 3, 1),
    })),
    goal: { target: 3_000_000, current: Math.round(2_520_000), daysLeft: 21 },
    funnel: [
      { label: "Watched", value: views },
      { label: "Watched 50%", value: Math.round(views * 0.52) },
      { label: "Engage", value: Math.round(views * 0.078) },
      { label: "Follow", value: Math.round(views * 0.0016) },
    ],
    retention: Array.from({ length: 31 }, (_, s) => ({
      second: s,
      pct: Math.max(12, Math.round(100 - s * 1.4 - (s > 3 ? 18 : s * 6) - Math.sin(s / 3) * 2)),
    })),
    heatmap: Array.from({ length: 7 }, (_, d) =>
      Array.from({ length: 24 }, (_, h) =>
        Math.round(
          Math.max(
            0,
            100 * Math.exp(-((h - 19.5) ** 2) / 18) * (d >= 5 ? 1.1 : 0.9) + ((h * 7 + d * 13) % 9),
          ),
        ),
      ),
    ),
    topShorts: shorts
      .map((s, i) => ({
        id: s.id,
        title: s.title,
        platforms: s.platforms,
        views: 40_000 + ((i * 97_000) % 640_000) + 20_000,
        engagement: 3 + (i % 6) + 0.2 * i,
        comments: s.commentCount,
      }))
      .sort((a, b) => b.views - a.views),
    series: [...new Set(shorts.map((s) => s.series ?? "Other"))].map((name, i) => ({
      name,
      shorts: shorts.filter((s) => (s.series ?? "Other") === name).length,
      views: 90_000 + i * 140_000,
    })),
    hookHold: [71, 68, 64, 58, 51, 44].map((pct, i) => ({ label: `${i + 2}s`, pct })),
    audience: {
      countries: [
        { name: "Indonesia", pct: 64 },
        { name: "Malaysia", pct: 12 },
        { name: "Philippines", pct: 8 },
        { name: "United States", pct: 6 },
        { name: "Other", pct: 10 },
      ],
      ages: [
        { label: "13-17", pct: 12 },
        { label: "18-24", pct: 41 },
        { label: "25-34", pct: 27 },
        { label: "35-44", pct: 12 },
        { label: "45+", pct: 8 },
      ],
    },
    accounts: accounts.map((a) => ({
      id: a.id,
      platform: a.platform,
      handle: a.handle,
      followers: a.followers,
      views: a.views30d,
      engagement: a.engagement,
      delta: a.followersDelta,
    })),
  };
  return result;
});

/* ---------- agent ---------- */

const msg = (
  role: AgentMessage["role"],
  text: string,
  extra: Partial<AgentMessage> = {},
): AgentMessage => ({
  id: uid(),
  role,
  text,
  at: nowIso(),
  tools: [],
  ideas: [],
  links: [],
  ...extra,
});

seed(() => ({
  agent: {
    messages: [],
    tasks: [
      {
        id: "T-1",
        title: "Post 3 shorts to TikTok at 19:00",
        detail: "Captions are written in English and Indonesian.",
        platform: "TikTok",
        done: false,
      },
      {
        id: "T-2",
        title: "Reply to 12 Instagram comments",
        detail: "Drafts are ready. Tone: friendly, no links.",
        platform: "Instagram",
        done: false,
      },
    ] satisfies AgentTask[],
  } satisfies AgentState,
}));

const agent = () => state.agent as AgentState;

function reply(text: string): AgentMessage {
  const t = text.toLowerCase();
  const isRepl = /repl|reply/.test(t);
  const isJob = /fail|retry|fix|render|job/.test(t);
  const isCal = /plan|calendar|empty|gap|calendar|schedule|empty/.test(t);
  if (isRepl)
    return msg(
      "agent",
      "I drafted replies for the unread comments. They wait in Inbox for you to send.",
      {
        tools: [{ name: "Inbox · read unread", detail: "12 unread" }],
        links: [{ label: "Open inbox", href: "/inbox" }],
        thoughtSec: 2.3,
      },
    );
  if (!isJob && !isCal && /ide|idea|comment|suggest|konten|content/.test(t)) {
    const ideas: AgentIdea[] = [
      { title: "Why geckos lick their own eyes", series: "Reptile room", added: false },
      { title: "3 substrate mistakes in a new tank", series: "Reptile room", added: false },
      { title: "Why cats knead blankets", series: "Cat corner", added: false },
    ];
    return msg(
      "agent",
      "I read the last 30 days of comments and your longest-watched shorts. These three ideas come up most often.",
      {
        tools: [
          { name: "Inbox · read comments", detail: "214 comments" },
          { name: "Analytics · top series", detail: "Reptile room is up 31%" },
        ],
        ideas,
        thoughtSec: 3.4,
      },
    );
  }
  if (!isJob && isCal)
    return msg(
      "agent",
      "Next week has empty days on Dec 16 and Dec 18. I drafted a short for each day with a full storyboard: 6 scenes, 30 seconds, 9:16. They wait for your approval.",
      {
        tools: [
          { name: "Calendar · read December", detail: "2 empty days next week" },
          { name: "Pipeline · ready shorts", detail: "Ideas" },
          { name: "Storyboard · plan every scene", detail: "12 scenes" },
        ],
        links: [{ label: "Open calendar", href: "/calendar" }],
        thoughtSec: 4.2,
        storyboards: [
          { title: "Gecko hide tour in 30s", scenes: 6, seconds: 30 },
          { title: "Hamster sand bath: yes or no", scenes: 6, seconds: 30 },
        ],
      },
    );
  if (/analitik|views|performa|analytics|performance/.test(t))
    return msg(
      "agent",
      "Views are up 18% over 30 days. Reptile room is strongest and 19:00 is still the best slot. Hooks under 3 seconds keep 71% of viewers.",
      {
        tools: [{ name: "Analytics · read numbers", detail: "30 days" }],
        links: [{ label: "Open analytics", href: "/analytics" }],
        thoughtSec: 2.1,
      },
    );
  if (isJob) {
    const failed = col<{ id: string; status: string }>("jobs").filter((j) => j.status === "failed");
    return msg(
      "agent",
      failed.length
        ? `${failed.length} job${failed.length > 1 ? "s" : ""} failed. The most common cause is textures above 8K. Compress them and re-render the affected shots.`
        : "No failed jobs right now.",
      {
        tools: [{ name: "Jobs · read failed", detail: "all jobs" }],
        links: [{ label: "Open jobs", href: "/jobs" }],
        thoughtSec: 1.6,
      },
    );
  }
  return msg(
    "agent",
    "I can read the pipeline, calendar, comments and analytics in this workspace. Try: new content ideas, empty days on the calendar, or this month's performance.",
    {
      tools: [{ name: "Workspace · read", detail: `${col("shorts").length} shorts` }],
      thoughtSec: 1.2,
    },
  );
}

route("GET", "/agent", () => agent());

route("POST", "/agent/messages", ({ body }) => {
  const { text } = body as { text: string };
  if (!text?.trim()) throw fail(400, "input.invalid", "Empty message.");
  const a = agent();
  a.messages.push(msg("user", text.trim()));
  const r = reply(text);
  a.messages.push(r);
  return a;
});

route("POST", "/agent/ideas", ({ body }) => {
  const { messageId, index } = body as { messageId: string; index: number | "all" };
  const a = agent();
  const m = a.messages.find((x) => x.id === messageId);
  if (!m) throw fail(404, "not_found", "Message not found.");
  const shorts = col<Short>("shorts");
  m.ideas.forEach((idea, i) => {
    if (idea.added || (index !== "all" && index !== i)) return;
    const id = `S-${nextSeq("short")}`;
    shorts.unshift({
      id,
      displayId: id,
      views: null,
      engagement: null,
      duration: null,
      time: null,
      revisionNote: null,
      cover: null,
      tag: "Agent idea",
      model: null,
      draftProgress: null,
      title: idea.title,
      series: idea.series,
      stage: "Ideas",
      platforms: ["TikTok"],
      lengthSec: 45,
      dueDate: null,
      scheduledAt: null,
      owners: [],
      tags: [],
      notes: "Idea from the agent.",
      commentCount: 0,
      currentJobId: null,
      updatedAt: nowIso(),
    });
    idea.added = true;
  });
  return a;
});

route("POST", "/agent/tasks/:id", ({ params, body }) => {
  const { decision } = body as { decision: "approve" | "dismiss" };
  const a = agent();
  const t = a.tasks.find((x) => x.id === params.id);
  if (!t) throw fail(404, "not_found", "Task not found.");
  t.done = true;
  a.messages.push(
    msg("agent", decision === "approve" ? `Approved: ${t.title}.` : `Declined: ${t.title}.`, {
      tools: [{ name: "Task", detail: t.id }],
    }),
  );
  return a;
});

route("DELETE", "/agent", () => {
  state.agent = { ...agent(), messages: [] };
  return agent();
});
