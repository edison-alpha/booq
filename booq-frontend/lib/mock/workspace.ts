import type {
  ApiKey,
  Asset,
  Channel,
  ChannelReport,
  InboxMessage,
  Integration,
  Member,
  Notification,
  Platform,
  Prefs,
  Workspace,
} from "@/lib/api/types";
import { col, conflict, fail, minutesAgo, nextSeq, nowIso, route, seed, state, uid } from "./core";

/* ---------- inbox ---------- */

type M = [
  id: string,
  user: string,
  platform: Platform,
  kind: InboxMessage["kind"],
  tag: InboxMessage["tag"],
  text: string,
  ago: number,
  unread: boolean,
  onShort: string | null,
  suggested: string,
];

const INBOX: M[] = [
  [
    "M-1",
    "nadia.meow",
    "TikTok",
    "Comment",
    "Question",
    "My cat does this when guests come over, hides under the bed and won't eat. Is that a sign of stress?",
    2,
    true,
    "3 signs your cat is stressed",
    "Yes, hiding and refusing food when guests visit is a common stress sign. Give your cat a quiet room with water and a litter box. If it still won't eat after 2 days, see a vet.",
  ],
  [
    "M-2",
    "fajar_h",
    "Instagram",
    "Comment",
    "Idea",
    "Can you make a video about cats that vomit after eating?",
    14,
    true,
    "Why cats knock things over",
    "Great idea! We noted it for an upcoming video. Meanwhile, eating too fast is a common cause.",
  ],
  [
    "M-3",
    "mika.kitchen",
    "Instagram",
    "DM",
    "Brand deal",
    "Hi, we are a cat litter brand and would like to work together",
    38,
    true,
    null,
    "Hi, thanks for reaching out. Could you email the product details and your partnership plan?",
  ],
  [
    "M-4",
    "tiwi.w",
    "YouTube",
    "Comment",
    "Praise",
    "This video helped so much, thanks!",
    60,
    false,
    "Snake shed: what's normal",
    "You're welcome! Glad it helped.",
  ],
  [
    "M-5",
    "rdarma",
    "TikTok",
    "Comment",
    "Needs a human",
    "This is wrong, chocolate isn't dangerous for dogs",
    120,
    true,
    "Foods toxic to cats",
    "Thanks for the feedback. Chocolate contains theobromine, which is harmful to dogs, so it is best avoided.",
  ],
  [
    "M-6",
    "maya.p",
    "Facebook",
    "Comment",
    "Question",
    "Where is the product link?",
    180,
    false,
    "Hamster wheel test",
    "Hi, the product link is in our bio.",
  ],
  [
    "M-7",
    "sinta.l",
    "Instagram",
    "Comment",
    "Question",
    "Is aspen safe for ball pythons too?",
    4,
    true,
    "Corn snake lid tip",
    "Yes, aspen works well for ball pythons. Keep it dry and spot clean daily.",
  ],
  [
    "M-8",
    "jakekeeps",
    "YouTube",
    "Comment",
    "Praise",
    "Finally someone explains the lid thing",
    18,
    false,
    "Corn snake lid tip",
    "Thanks! Part two is coming Friday.",
  ],
  [
    "M-9",
    "rizkydoang",
    "Instagram",
    "DM",
    "Idea",
    "Part 2 with a king snake please",
    60,
    false,
    null,
    "Noted! We will add a king snake to the list.",
  ],
];

/* ---------- research ---------- */

type C = [
  id: string,
  handle: string,
  platform: Platform,
  niche: string,
  followers: string,
  avg: string,
  cadence: string,
  format: string,
  status: Channel["status"],
  progress: number,
];

const CHANNELS: C[] = [
  [
    "C-1",
    "@dapurkucing.id",
    "TikTok",
    "Cat care",
    "412K",
    "188K",
    "9 / week",
    "POV skit",
    "Analyzed",
    1,
  ],
  [
    "C-2",
    "@aquascape.lab",
    "Instagram",
    "Aquarium",
    "238K",
    "94K",
    "5 / week",
    "Before / after",
    "Analyzed",
    1,
  ],
  [
    "C-3",
    "Reptile Room",
    "YouTube",
    "Reptiles",
    "1.1M",
    "320K",
    "4 / week",
    "Myth vs fact",
    "Researching",
    0.62,
  ],
  ["C-4", "@birbtalks", "TikTok", "Birds", "96K", "41K", "12 / week", "Listicle", "Queued", 0],
  [
    "C-5",
    "@hamsterhaven",
    "Instagram",
    "Small pets",
    "57K",
    "22K",
    "3 / week",
    "Tutorial",
    "New posts",
    1,
  ],
  ["C-6", "@petfluencer.priv", "Instagram", "Dogs", "-", "-", "-", "", "Private", 0],
];

/* ---------- assets ---------- */

type A = [
  id: string,
  name: string,
  kind: Asset["kind"],
  size: string,
  meta: string,
  dur: string | null,
  folder: string,
  usedIn: string[],
];

const ASSETS: A[] = [
  [
    "F-1",
    "Corn snake final v3.mp4",
    "Video",
    "42 MB",
    "Dipakai di 3 post",
    "0:27",
    "Reptile room",
    ["Corn snake: lid lock tip"],
  ],
  [
    "F-2",
    "Gecko tank set",
    "3D set",
    "1.2 GB",
    "14 shot",
    null,
    "Reptile room",
    ["Gecko tank upgrade in 60s"],
  ],
  [
    "F-3",
    "Nadia VO · gecko happy",
    "Audio",
    "1.1 MB",
    "ElevenLabs",
    "0:31",
    "Reptile room",
    ["5 signs your gecko is happy"],
  ],
  [
    "F-4",
    "Cat bed before.jpg",
    "Image",
    "3.4 MB",
    "Dari Drive",
    null,
    "Cat corner",
    ["Cat bed: before and after"],
  ],
  [
    "F-5",
    "Betta tank render",
    "Video",
    "68 MB",
    "Rendering",
    "0:45",
    "Raw footage",
    ["Betta tank in 45 seconds"],
  ],
  ["F-6", "Lo-fi pet loop", "Audio", "2.8 MB", "Bebas royalti", "1:12", "Brand kit", []],
  [
    "F-7",
    "Hamster wheel b-roll",
    "Video",
    "24 MB",
    "",
    "0:12",
    "Small pets",
    ["Hamster wheel test"],
  ],
  ["F-8", "Bia Studio logo kit", "Brand", "8 file", "SVG, PNG", null, "Brand kit", []],
  [
    "F-9",
    "Parrot cage set",
    "3D set",
    "860 MB",
    "9 shot",
    null,
    "Raw footage",
    ["Parrot boredom fixes"],
  ],
  ["F-10", "End card template", "Brand", "1 file", "9:16", null, "Brand kit", []],
];

/* ---------- integrations ---------- */

type I = [
  id: string,
  name: string,
  group: Integration["group"],
  description: string,
  enabled: boolean,
  note: string,
];

const INTEGRATIONS: I[] = [
  ["claude", "Claude", "AI models", "Script, captions and agent", true, "Default"],
  [
    "elevenlabs",
    "ElevenLabs",
    "AI models",
    "Voice-over with per-word timestamps",
    true,
    "5 voices",
  ],
  ["openai", "OpenAI", "AI models", "Drafts and titles", false, ""],
  ["gemini", "Gemini", "AI models", "Breakdown of long videos", false, ""],
  ["googledrive", "Google Drive", "Storage and workflow", "Pull raw footage", false, ""],
  ["notion", "Notion", "Storage and workflow", "Content calendar sync", true, "1 database"],
  ["slack", "Slack", "Storage and workflow", "Approvals through a channel", false, ""],
  ["zapier", "Zapier", "Storage and workflow", "Trigger 6,000 apps", false, ""],
  ["canva", "Canva", "Storage and workflow", "Thumbnails and covers", false, ""],
  ["mcp", "MCP server", "Storage and workflow", "Bring your own tools", false, ""],
  [
    "googlecalendar",
    "Google Calendar",
    "Storage and workflow",
    "Two-way calendar sync",
    true,
    "Bia content calendar",
  ],
];

seed(() => ({
  inbox: INBOX.map(
    ([
      id,
      username,
      platform,
      kind,
      tag,
      text,
      ago,
      unread,
      onShort,
      suggestedReply,
    ]): InboxMessage => ({
      id,
      username,
      platform,
      kind,
      tag,
      text,
      at: minutesAgo(ago),
      unread,
      done: false,
      onShort,
      suggestedReply,
      reply: null,
    }),
  ),
  channels: CHANNELS.map(
    ([
      id,
      handle,
      platform,
      niche,
      followers,
      avgViews,
      cadence,
      format,
      status,
      progress,
    ]): Channel => ({
      id,
      handle,
      platform,
      niche,
      followers,
      avgViews,
      cadence,
      format,
      status,
      progress,
      analyzedAt: status === "Analyzed" ? minutesAgo(180) : null,
    }),
  ),
  assets: ASSETS.map(([id, name, kind, size, meta, duration, folder, usedIn]): Asset => ({
    id,
    name,
    kind,
    size,
    meta,
    duration,
    folder,
    createdAt: minutesAgo(600),
    usedIn,
  })),
  integrations: INTEGRATIONS.map(([id, name, group, description, enabled, note]): Integration => ({
    id,
    name,
    group,
    description,
    enabled,
    note,
    connect: "none",
  })),
  members: [
    {
      id: "AR",
      name: "Arya Ramadhan",
      email: "arya@biastudio.co",
      role: "Owner",
      workspaces: ["Bia Studio", "Bay Kitchen", "Pet Lab Personal"],
      twoFactor: "on",
      lastActive: minutesAgo(0),
    },
    {
      id: "DS",
      name: "Dewi Saraswati",
      email: "dewi@biastudio.co",
      role: "Admin",
      workspaces: ["Bia Studio", "Bay Kitchen"],
      twoFactor: "on",
      lastActive: minutesAgo(12),
    },
    {
      id: "SL",
      name: "Sari Lestari",
      email: "sari@biastudio.co",
      role: "Editor",
      workspaces: ["Bia Studio"],
      twoFactor: "on",
      lastActive: minutesAgo(120),
    },
    {
      id: "JK",
      name: "Joko Kurniawan",
      email: "joko@biastudio.co",
      role: "Reviewer",
      workspaces: ["Bia Studio"],
      twoFactor: "off",
      lastActive: minutesAgo(1500),
    },
    {
      id: "RD",
      name: "Rizky Darmawan",
      email: "rizky@biastudio.co",
      role: "Editor",
      workspaces: ["Bia Studio"],
      twoFactor: "pending",
      lastActive: minutesAgo(3000),
    },
  ] satisfies Member[],
  workspaces: [
    {
      id: "W-1",
      name: "Bia Studio",
      shorts: 26,
      accounts: 6,
      members: 5,
      brandVoice:
        "Friendly, brief, no jargon. Short sentences. Light jokes are fine, never preachy.",
      postingTimes: ["12:30", "19:00", "20:30"],
      dailyBudgetUsd: 5,
      monthlyBudgetUsd: 100,
      spentMonthUsd: 41.8,
      skills: [],
      visualStyle: "",
      icon: "",
      color: "#2563eb",
    },
    {
      id: "W-2",
      name: "Bay Kitchen",
      shorts: 2,
      accounts: 3,
      members: 2,
      brandVoice: "Warm and practical. Recipes get straight to the point.",
      postingTimes: ["11:00", "18:00"],
      dailyBudgetUsd: 3,
      monthlyBudgetUsd: 50,
      spentMonthUsd: 12.4,
      skills: [],
      visualStyle: "",
      icon: "",
      color: "#2563eb",
    },
    {
      id: "W-3",
      name: "Pet Lab Personal",
      shorts: 1,
      accounts: 1,
      members: 1,
      brandVoice: "Experimental. Log results as they are.",
      postingTimes: ["19:00"],
      dailyBudgetUsd: 1,
      monthlyBudgetUsd: 10,
      spentMonthUsd: 0.6,
      skills: [],
      visualStyle: "",
      icon: "",
      color: "#2563eb",
    },
  ] satisfies Workspace[],
  apiKeys: [
    {
      id: "K-1",
      name: "n8n automation",
      createdAt: minutesAgo(60 * 24 * 40),
      lastUsed: minutesAgo(120),
    },
    {
      id: "K-2",
      name: "Local MCP server",
      createdAt: minutesAgo(60 * 24 * 54),
      lastUsed: minutesAgo(1500),
    },
  ] satisfies ApiKey[],
  prefs: {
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
  } satisfies Prefs,
  notifications: [
    {
      id: "N-1",
      title: "Dewi asked for a revision",
      detail: "Hook line on 3 hamster owner mistakes",
      at: minutesAgo(8),
      unread: true,
      kind: "Mentions",
      href: "/jobs/JOB-1039",
    },
    {
      id: "N-2",
      title: "Render finished",
      detail: "Betta tank thumbnails siap ditinjau",
      at: minutesAgo(12),
      unread: true,
      kind: "Jobs",
      href: "/jobs",
    },
    {
      id: "N-3",
      title: "Sign-in for X expired",
      detail: "@biastudio needs to sign in again",
      at: minutesAgo(120),
      unread: true,
      kind: "Accounts",
      href: "/accounts",
    },
    {
      id: "N-4",
      title: "Channel research finished",
      detail: "@dapurkucing.id · 118 posts read",
      at: minutesAgo(180),
      unread: false,
      kind: "Jobs",
      href: "/research/C-1",
    },
    {
      id: "N-5",
      title: "Sari approved 3 shorts",
      detail: "Scheduled Thursday to Saturday, 7 PM",
      at: minutesAgo(1560),
      unread: false,
      kind: "Mentions",
      href: "/calendar",
    },
  ] satisfies Notification[],
}));

const notFound = (what: string) => fail(404, "not_found", `${what} not found.`);
const find = <T extends { id: string }>(name: string, id: string, what: string): T => {
  const x = col<T>(name).find((i) => i.id === id);
  if (!x) throw notFound(what);
  return x;
};

/* inbox */
route("GET", "/inbox", () => ({
  data: [...col<InboxMessage>("inbox")].sort((a, b) => b.at.localeCompare(a.at)),
  nextCursor: null,
}));
route("POST", "/inbox/:id/reply", ({ params, body }) => {
  const m = find<InboxMessage>("inbox", params.id, "Message");
  const { text } = body as { text: string };
  if (!text?.trim()) throw fail(400, "input.invalid", "The reply is empty.");
  if (m.tag === "Needs a human" && text === m.suggestedReply)
    throw conflict(
      "inbox.needs_human",
      "This message needs your own answer. Edit the reply before sending.",
    );
  Object.assign(m, { reply: text.trim(), done: true, unread: false });
  return m;
});
route("POST", "/inbox/:id/state", ({ params, body }) => {
  const m = find<InboxMessage>("inbox", params.id, "Message");
  Object.assign(m, body as Partial<InboxMessage>);
  return m;
});

/* research */
route("GET", "/channels", () => ({ data: col<Channel>("channels"), nextCursor: null }));
route("POST", "/channels", ({ body }) => {
  const { handle, platform } = body as { handle: string; platform: Platform };
  if (!handle?.trim()) throw fail(400, "input.invalid", "A handle is required.");
  if (col<Channel>("channels").some((c) => c.handle === handle.trim()))
    throw conflict("channel.duplicate", "This channel already exists.");
  const c: Channel = {
    id: `C-${nextSeq("channel")}`,
    handle: handle.trim(),
    platform,
    niche: "-",
    followers: "-",
    avgViews: "-",
    cadence: "-",
    format: "",
    status: "Queued",
    progress: 0,
    analyzedAt: null,
  };
  col<Channel>("channels").unshift(c);
  return c;
});
route("GET", "/channels/:id", ({ params }) => {
  const c = find<Channel>("channels", params.id, "Channel");
  const report: ChannelReport = {
    ...c,
    topPosts: [
      {
        title: "POV: your cat knows you are late home",
        views: "1.2M",
        hook: "Open on the cat face, 1 second with no text",
      },
      {
        title: "5 signs your cat loves you",
        views: "860K",
        hook: "A number in the first sentence",
      },
      { title: "Why cats knead", views: "640K", hook: "A question answered at second 8" },
    ],
    patterns: [
      { label: "Hook under 3 seconds", pct: 78 },
      { label: "Large on-screen text", pct: 64 },
      { label: "Original sound, no music", pct: 41 },
    ],
    bestTimes: ["Thu 19:00", "Sat 12:00", "Sun 20:00"],
    ideas: [
      "Reptile version of the POV skit",
      "A 'signs your pet is stressed' series for 3 animals",
      "Before/after enclosure setup",
    ],
  };
  return report;
});
route("POST", "/channels/:id/refresh", ({ params }) => {
  const c = find<Channel>("channels", params.id, "Channel");
  if (c.status === "Private")
    throw conflict("channel.private", "Private accounts cannot be analyzed.");
  Object.assign(c, { status: "Analyzed", progress: 1, analyzedAt: nowIso() });
  return c;
});
route("DELETE", "/channels/:id", ({ params }) => {
  const list = col<Channel>("channels");
  const i = list.findIndex((c) => c.id === params.id);
  if (i < 0) throw notFound("Channel");
  list.splice(i, 1);
  return undefined;
});

/* assets */
route("GET", "/assets", () => ({ data: col<Asset>("assets"), nextCursor: null }));
route("GET", "/assets/:id", ({ params }) => find<Asset>("assets", params.id, "Asset"));
route("POST", "/assets", ({ body }) => {
  const { name, kind, size, folder } = body as Pick<Asset, "name" | "kind" | "size" | "folder">;
  if (!name?.trim()) throw fail(400, "input.invalid", "File name is required.");
  const a: Asset = {
    id: `F-${nextSeq("asset")}`,
    name: name.trim(),
    kind,
    size,
    meta: "Uploaded just now",
    duration: null,
    folder: folder || "Raw footage",
    createdAt: nowIso(),
    usedIn: [],
  };
  col<Asset>("assets").unshift(a);
  return a;
});
route("PATCH", "/assets/:id", ({ params, body }) =>
  Object.assign(find<Asset>("assets", params.id, "Asset"), body as Partial<Asset>),
);
route("DELETE", "/assets/:id", ({ params }) => {
  const list = col<Asset>("assets");
  const a = list.find((x) => x.id === params.id);
  if (!a) throw notFound("Asset");
  if (a.usedIn.length)
    throw conflict(
      "asset.in_use",
      `Used by ${a.usedIn.length} short(s). Detach it first before deleting.`,
    );
  list.splice(list.indexOf(a), 1);
  return undefined;
});

/* integrations */
route("GET", "/integrations", () => ({ data: col<Integration>("integrations"), nextCursor: null }));
route("GET", "/integrations/:id", ({ params }) =>
  find<Integration>("integrations", params.id, "Integration"),
);
route("PATCH", "/integrations/:id", ({ params, body }) =>
  Object.assign(
    find<Integration>("integrations", params.id, "Integration"),
    body as Partial<Integration>,
  ),
);

/* team */
route("GET", "/members", () => ({ data: col<Member>("members"), nextCursor: null }));
route("GET", "/members/:id", ({ params }) => find<Member>("members", params.id, "Member"));
route("POST", "/members", ({ body }) => {
  const { email, role } = body as { email: string; role: Member["role"] };
  if (!/^\S+@\S+\.\S+$/.test(email ?? "")) throw fail(400, "input.invalid", "Invalid email.");
  if (col<Member>("members").some((m) => m.email === email))
    throw conflict("member.duplicate", "This email was already invited.");
  const m: Member = {
    id: uid().slice(0, 4).toUpperCase(),
    name: email.split("@")[0],
    email,
    role,
    workspaces: ["Bia Studio"],
    twoFactor: "pending",
    lastActive: nowIso(),
  };
  col<Member>("members").push(m);
  return m;
});
route("PATCH", "/members/:id", ({ params, body }) => {
  const m = find<Member>("members", params.id, "Member");
  if (
    m.role === "Owner" &&
    (body as Partial<Member>).role &&
    (body as Partial<Member>).role !== "Owner"
  )
    throw conflict("member.owner", "The owner cannot be demoted. Transfer ownership first.");
  return Object.assign(m, body as Partial<Member>);
});
route("DELETE", "/members/:id", ({ params }) => {
  const list = col<Member>("members");
  const m = list.find((x) => x.id === params.id);
  if (!m) throw notFound("Member");
  if (m.role === "Owner") throw conflict("member.owner", "The owner cannot be removed.");
  list.splice(list.indexOf(m), 1);
  return undefined;
});

/* workspaces and settings */
route("GET", "/workspaces", () => ({ data: col<Workspace>("workspaces"), nextCursor: null }));
route("GET", "/workspaces/:id", ({ params }) =>
  find<Workspace>("workspaces", params.id, "Workspace"),
);
route("POST", "/workspaces", ({ body }) => {
  const { name } = body as { name: string };
  if (!name?.trim()) throw fail(400, "input.invalid", "Workspace name is required.");
  const w: Workspace = {
    id: `W-${col("workspaces").length + 1}`,
    name: name.trim(),
    shorts: 0,
    accounts: 0,
    members: 1,
    brandVoice: "",
    postingTimes: ["19:00"],
    dailyBudgetUsd: 2,
    monthlyBudgetUsd: 30,
    spentMonthUsd: 0,
    skills: [],
    visualStyle: "",
    icon: "",
    color: "#2563eb",
  };
  col<Workspace>("workspaces").push(w);
  return w;
});
route("PATCH", "/workspaces/:id", ({ params, body }) => {
  const patch = body as Partial<Workspace>;
  if (
    patch.dailyBudgetUsd != null &&
    patch.monthlyBudgetUsd != null &&
    patch.dailyBudgetUsd > patch.monthlyBudgetUsd
  )
    throw fail(400, "input.invalid", "The daily limit cannot exceed the monthly limit.");
  return Object.assign(find<Workspace>("workspaces", params.id, "Workspace"), patch);
});
route("DELETE", "/workspaces/:id", ({ params }) => {
  const list = col<Workspace>("workspaces");
  if (list.length < 2) throw conflict("workspace.last", "There must be at least one workspace.");
  const i = list.findIndex((w) => w.id === params.id);
  if (i < 0) throw notFound("Workspace");
  list.splice(i, 1);
  return undefined;
});
route("GET", "/prefs", () => state.prefs);
route("PATCH", "/prefs", ({ body }) => Object.assign(state.prefs as Prefs, body as Partial<Prefs>));
route("GET", "/api-keys", () => ({ data: col<ApiKey>("apiKeys"), nextCursor: null }));
route("POST", "/api-keys", ({ body }) => {
  const { name } = body as { name: string };
  if (!name?.trim()) throw fail(400, "input.invalid", "Key name is required.");
  const k: ApiKey = {
    id: `K-${uid().slice(0, 4)}`,
    name: name.trim(),
    createdAt: nowIso(),
    lastUsed: "",
  };
  col<ApiKey>("apiKeys").push(k);
  return { ...k, secret: `booq_mock_${uid().replaceAll("-", "")}` };
});
route("DELETE", "/api-keys/:id", ({ params }) => {
  const list = col<ApiKey>("apiKeys");
  const i = list.findIndex((k) => k.id === params.id);
  if (i < 0) throw notFound("Key");
  list.splice(i, 1);
  return undefined;
});
route("GET", "/notifications", () => ({
  data: col<Notification>("notifications"),
  nextCursor: null,
}));
route("POST", "/notifications/read", () => {
  for (const n of col<Notification>("notifications")) n.unread = false;
  return { data: col<Notification>("notifications"), nextCursor: null };
});
