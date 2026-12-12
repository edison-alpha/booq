import type {
  CreateRevisionInput,
  CreateShortInput,
  Job,
  JobDetail,
  JobRevision,
  JobStatus,
  JobStep,
  JobType,
  Me,
  Platform,
  Short,
  ShortDetail,
  ScriptBeat,
  Stage,
} from "@/lib/api/types";
import { postsForShort } from "./posts";
import {
  col,
  conflict,
  daysFromNow,
  fail,
  minutesAgo,
  nextSeq,
  nowIso,
  page,
  route,
  seed,
  state,
  uid,
} from "./core";

type S = [
  id: string,
  title: string,
  series: string,
  stage: Stage,
  platforms: Platform[],
  day: number,
  owners: string[],
  comments: number,
  notes?: string,
  job?: string,
];

const COVER: Record<string, string> = {
  "S-105": "gecko",
  "S-106": "cat",
  "S-107": "hamster",
  "S-108": "snake",
  "S-109": "cat",
  "S-110": "parrot",
  "S-111": "hamster",
  "S-112": "gecko",
  "S-113": "dog",
  "S-114": "betta",
  "S-115": "cat",
  "S-116": "dog",
  "S-117": "parrot",
  "S-118": "snake",
  "S-119": "cat",
  "S-120": "hamster",
  "S-121": "gecko",
  "S-122": "parrot",
  "S-123": "cat",
  "S-124": "hamster",
  "S-125": "betta",
  "S-126": "parrot",
};
const STATS: Record<string, [number, number]> = {
  "S-121": [412000, 8.9],
  "S-122": [96000, 6.1],
  "S-123": [38000, 3.2],
  "S-124": [684000, 7.2],
  "S-125": [276000, 5.8],
  "S-126": [52000, 4.4],
};
const TIMES: Record<string, string> = {
  "S-113": "20:30",
  "S-114": "19:00",
  "S-115": "18:00",
  "S-116": "12:00",
  "S-117": "19:30",
  "S-118": "19:00",
  "S-119": "12:30",
  "S-120": "18:00",
};
const REVS: Record<string, string> = { "S-111": "Hook line · v2", "S-112": "Shots 6 to 14 · v3" };
const DURS: Record<string, string> = {
  "S-108": "0:41",
  "S-109": "0:44",
  "S-110": "0:53",
  "S-111": "0:41",
  "S-112": "0:50",
  "S-113": "0:47",
  "S-114": "0:45",
  "S-115": "0:31",
  "S-116": "0:37",
  "S-117": "0:43",
  "S-118": "0:33",
  "S-119": "0:29",
  "S-120": "0:35",
  "S-121": "0:38",
  "S-122": "0:31",
  "S-123": "0:46",
  "S-124": "0:43",
  "S-125": "0:55",
  "S-126": "0:28",
};
const TAGS: Record<string, string> = { "S-101": "From Inbox", "S-103": "Agent idea" };
const MODELS: Record<string, [string, number]> = {
  "S-105": ["Claude", 0.7],
  "S-106": ["GPT-5", 0.4],
  "S-107": ["Gemini", 0.2],
};

const SHORTS: S[] = [
  [
    "S-101",
    "Why bearded dragons wave at you",
    "Reptile room",
    "Ideas",
    ["TikTok", "YouTube"],
    14,
    ["AR"],
    6,
    "From comment trend: 214 people asked this week.",
  ],
  [
    "S-102",
    "Hamster wheel size test",
    "Small pets",
    "Ideas",
    ["Instagram"],
    15,
    ["SL"],
    2,
    "Compare 3 wheel sizes with a ruler overlay.",
  ],
  [
    "S-103",
    "Goldfish bowl myth in 30s",
    "Fish",
    "Ideas",
    ["TikTok", "Instagram", "YouTube"],
    16,
    ["DS"],
    0,
  ],
  ["S-104", "Budgie toy rotation plan", "Birds", "Ideas", ["Threads", "X"], 18, ["AR"], 1],
  [
    "S-105",
    "5 signs your gecko is happy",
    "Reptile room",
    "Scripting",
    ["TikTok", "Instagram"],
    12,
    ["AR", "DS"],
    4,
    "Claude draft v2 · 128 words · hook A/B ready",
  ],
  [
    "S-106",
    "Cat bed placement rules",
    "Cat corner",
    "Scripting",
    ["Instagram", "Facebook"],
    12,
    ["DS"],
    3,
    "Draft waiting for brand voice check",
  ],
  [
    "S-107",
    "Rabbit diet: hay first",
    "Small pets",
    "Scripting",
    ["YouTube"],
    13,
    ["SL"],
    0,
    "Outline only",
  ],
  [
    "S-108",
    "Corn snake: the perfect home",
    "Reptile room",
    "Producing",
    ["TikTok", "Instagram"],
    10,
    ["AR"],
    5,
    undefined,
    "JOB-1042",
  ],
  [
    "S-109",
    "Why your cat ignores the new bed",
    "Cat corner",
    "Producing",
    ["Instagram", "Facebook"],
    10,
    ["DS"],
    2,
    undefined,
    "JOB-1041",
  ],
  [
    "S-110",
    "Parrot boredom fixes",
    "Birds",
    "Producing",
    ["TikTok", "X"],
    11,
    ["DS", "SL"],
    1,
    undefined,
    "JOB-1038",
  ],
  [
    "S-111",
    "3 hamster owner mistakes",
    "Small pets",
    "Needs revision",
    ["YouTube", "TikTok"],
    10,
    ["SL"],
    7,
    "Dewi: the hook line sounds like an ad. Make it a question.",
    "JOB-1039",
  ],
  [
    "S-112",
    "Gecko tank upgrade in 60s",
    "Reptile room",
    "Needs revision",
    ["YouTube"],
    9,
    ["AR"],
    3,
    "Render failed at shot 6. Texture too large.",
    "JOB-1040",
  ],
  [
    "S-113",
    "Filming pets for Shorts: 5 tips",
    "Creator tips",
    "Ready to post",
    ["YouTube", "Threads", "TikTok"],
    10,
    ["AR"],
    2,
    "Captions written for 3 platforms. Waiting for your approval.",
    "JOB-1037",
  ],
  [
    "S-114",
    "Betta tank in 45 seconds",
    "Fish",
    "Ready to post",
    ["Instagram"],
    11,
    ["SL"],
    0,
    "Revision 1 open. Thumbnail picked.",
    "JOB-1043",
  ],
  [
    "S-115",
    "3 signs your cat is stressed",
    "Cat corner",
    "Ready to post",
    ["TikTok", "Instagram"],
    10,
    ["SL"],
    312,
    "Script v2, voice changed",
  ],
  [
    "S-116",
    "How to bathe a dog without the drama",
    "Dogs",
    "Ready to post",
    ["YouTube", "TikTok", "Facebook"],
    11,
    ["DS"],
    0,
    "New upload",
  ],
  [
    "S-117",
    "Foods toxic to cats",
    "Cat corner",
    "Ready to post",
    ["TikTok"],
    12,
    ["SL"],
    0,
    "Joko asked for changes",
  ],
  [
    "S-118",
    "Corn snake: lid lock tip",
    "Reptile room",
    "Scheduled",
    ["Instagram", "Threads", "X"],
    10,
    ["AR"],
    1,
    undefined,
    "JOB-1034",
  ],
  [
    "S-119",
    "Cat bed: before and after",
    "Cat corner",
    "Scheduled",
    ["Instagram", "TikTok"],
    11,
    ["DS"],
    0,
    undefined,
    "JOB-1035",
  ],
  [
    "S-120",
    "Feeding chart for hamsters",
    "Small pets",
    "Scheduled",
    ["Facebook", "YouTube"],
    12,
    ["SL"],
    3,
  ],
  [
    "S-121",
    "Snake shed: what's normal",
    "Reptile room",
    "Published",
    ["TikTok", "Instagram", "YouTube"],
    2,
    ["AR"],
    9,
    undefined,
    "JOB-1033",
  ],
  ["S-122", "Parakeet bath time", "Birds", "Published", ["Instagram", "Threads"], 3, ["DS"], 4],
  [
    "S-123",
    "Why cats knock things over",
    "Cat corner",
    "Published",
    ["TikTok", "Facebook"],
    4,
    ["SL"],
    12,
  ],
  ["S-124", "Hamster wheel test", "Small pets", "Published", ["Instagram"], 1, ["SL"], 22],
  [
    "S-125",
    "Betta tank thumbnails",
    "Fish",
    "Published",
    ["Instagram"],
    6,
    ["SL"],
    6,
    undefined,
    "JOB-1036",
  ],
  ["S-126", "Budgie toys", "Birds", "Published", ["TikTok"], 7, ["AR"], 3],
];

type J = [
  id: string,
  sid: string,
  type: JobType,
  status: JobStatus,
  p: number,
  step: string,
  sub: string,
  platforms: Platform[],
  ago: number,
  rev?: number,
  err?: string,
];

const JOBS: J[] = [
  [
    "JOB-1046",
    "S-107",
    "create_video",
    "queued",
    0,
    "Queued",
    "Waiting for an open render slot",
    ["YouTube"],
    2,
  ],
  [
    "JOB-1045",
    "S-103",
    "voice_over",
    "queued",
    0,
    "Queued",
    "Waiting for script v2",
    ["TikTok", "YouTube"],
    8,
  ],
  [
    "JOB-1043",
    "S-114",
    "re_render",
    "needs_revision",
    0.5,
    "Render",
    "Revision 1 · colors too warm",
    ["Instagram"],
    25,
  ],
  [
    "JOB-1042",
    "S-108",
    "create_video",
    "running",
    0.64,
    "Render",
    "shot 9 of 14",
    ["TikTok", "Instagram"],
    2,
    2,
  ],
  [
    "JOB-1041",
    "S-109",
    "voice_over",
    "running",
    0.38,
    "Voice-over",
    "ElevenLabs · Rina",
    ["Instagram", "Facebook"],
    6,
  ],
  [
    "JOB-1040",
    "S-112",
    "re_render",
    "failed",
    0.46,
    "Render",
    "stopped at shot 6",
    ["YouTube"],
    12,
    3,
    "The 3D set uses textures above 8K. Compress the textures, then re-render shots 6 to 14.",
  ],
  [
    "JOB-1039",
    "S-111",
    "create_video",
    "needs_revision",
    0.22,
    "Script",
    "hook line ditandai",
    ["YouTube", "TikTok"],
    25,
    2,
  ],
  ["JOB-1038", "S-110", "captions", "running", 0.82, "Caption", "2 bahasa", ["TikTok", "X"], 31],
  [
    "JOB-1037",
    "S-113",
    "publish",
    "waiting_approval",
    0.9,
    "Publish",
    "Waiting for your approval",
    ["YouTube", "Threads"],
    48,
  ],
  ["JOB-1036", "S-125", "thumbnail", "done", 1, "Thumbnail", "3 opsi siap", ["Instagram"], 62],
  [
    "JOB-1035",
    "S-119",
    "create_video",
    "queued",
    0,
    "Queued",
    "Queued behind 2 renders",
    ["Instagram", "TikTok"],
    70,
  ],
  [
    "JOB-1034",
    "S-118",
    "publish",
    "done",
    1,
    "Publish",
    "Terposting ke 3 platform",
    ["Instagram", "Threads", "X"],
    120,
  ],
  [
    "JOB-1033",
    "S-121",
    "publish",
    "done",
    1,
    "Publish",
    "Terposting ke 2 akun",
    ["TikTok", "YouTube"],
    60,
  ],
];

export const ME: Me = {
  id: "u-owner",
  email: "owner@booq.local",
  name: "booq owner",
  avatarUrl: null,
};

seed(() => {
  const shorts: Short[] = SHORTS.map(
    ([id, title, series, stage, platforms, day, owners, comments, notes, job]) => ({
      id,
      displayId: id,
      views: STATS[id]?.[0] ?? null,
      engagement: STATS[id]?.[1] ?? null,
      duration: DURS[id] ?? null,
      time: TIMES[id] ?? null,
      revisionNote: REVS[id] ?? null,
      cover: COVER[id] ?? null,
      tag: TAGS[id] ?? null,
      model: MODELS[id]?.[0] ?? null,
      draftProgress: MODELS[id]?.[1] ?? null,
      title,
      series,
      stage,
      platforms,
      lengthSec: 45,
      dueDate: daysFromNow(day - 10),
      scheduledAt: stage === "Scheduled" ? daysFromNow(day - 10, 19) : null,
      owners,
      tags: [],
      notes: notes ?? "",
      commentCount: comments,
      currentJobId: job ?? null,
      updatedAt: minutesAgo(day * 30),
    }),
  );
  const titles = new Map(shorts.map((s) => [s.id, s.title]));
  const jobs: Job[] = JOBS.map(
    ([id, sid, type, status, p, step, sub, platforms, ago, rev, err]) => ({
      id,
      displayId: id,
      type,
      status,
      shortId: sid,
      shortTitle: titles.get(sid) ?? null,
      platforms,
      currentStep: `${step} · ${sub}`,
      progress: p,
      revisionNo: rev ?? 1,
      costUsd: Math.round(p * 2.4 * 100) / 100,
      errorCode: err ? "render.failed" : null,
      errorDetail: err ?? null,
      requestedBy: "user",
      updatedAt: minutesAgo(ago),
    }),
  );
  return {
    shorts,
    jobs,
    seq: {
      short: 130,
      job: 1047,
      post: 200,
      asset: 20,
      account: 20,
      channel: 10,
      message: 20,
      note: 10,
    },
  };
});

/* Allowed manual moves, from the short state machine. */
const MOVES: Partial<Record<Stage, Stage[]>> = {
  Ideas: ["Scripting"],
  Scripting: ["Producing"],
  Producing: ["Needs revision", "Ready to post"],
  "Needs revision": ["Producing"],
  "Ready to post": ["Scheduled"],
  Scheduled: ["Ready to post"],
};

route("GET", "/me", () => ME);
route("POST", "/auth/logout", () => undefined);

route("GET", "/shorts", ({ query }) => {
  const q = query.get("q")?.toLowerCase();
  const stage = query.get("stage");
  const items = col<Short>("shorts")
    .filter((s) => (!q || s.title.toLowerCase().includes(q)) && (!stage || s.stage === stage))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return page(items, query);
});

route("GET", "/shorts/:id", ({ params }) => {
  const s = col<Short>("shorts").find((x) => x.id === params.id);
  if (!s) throw fail(404, "not_found", "Short not found.");
  return shortDetail(s);
});

route("POST", "/shorts", ({ body }) => {
  const input = body as CreateShortInput;
  if (!input.title?.trim()) throw fail(400, "input.invalid", "A title is required.");
  const id = `S-${nextSeq("short")}`;
  const short: Short = {
    id,
    displayId: id,
    views: null,
    engagement: null,
    duration: null,
    time: null,
    revisionNote: null,
    cover: null,
    tag: null,
    model: null,
    draftProgress: null,
    title: input.title.trim(),
    series: input.series ?? null,
    stage: input.stage ?? "Ideas",
    platforms: input.platforms,
    lengthSec: input.lengthSec,
    dueDate: input.dueDate ?? null,
    scheduledAt: null,
    owners: [],
    tags: [],
    notes: "",
    commentCount: 0,
    currentJobId: null,
    updatedAt: nowIso(),
  };
  col<Short>("shorts").unshift(short);
  return short;
});

route("PATCH", "/shorts/:id", ({ params, body }) => {
  const s = col<Short>("shorts").find((x) => x.id === params.id);
  if (!s) throw fail(404, "not_found", "Short not found.");
  const patch = body as Partial<Short>;
  if (patch.stage && patch.stage !== s.stage) {
    const ok = patch.stage === "Ideas" || MOVES[s.stage]?.includes(patch.stage);
    if (!ok)
      throw conflict(
        "stage.invalid_transition",
        `Short di "${s.stage}" cannot move straight to "${patch.stage}".`,
      );
    if (s.stage === "Producing" && patch.stage === "Ready to post") {
      const job = col<Job>("jobs").find((j) => j.id === s.currentJobId);
      if (job?.status !== "done")
        throw conflict(
          "stage.invalid_transition",
          "The render is not finished, so the short is not ready to post.",
        );
    }
    if (patch.stage === "Scheduled")
      throw conflict(
        "stage.invalid_transition",
        "Schedule through Composer so the platforms and time are clear.",
      );
  }
  Object.assign(s, patch, { updatedAt: nowIso() });
  return s;
});

route("GET", "/jobs", ({ query }) => {
  tick();
  const items = [...col<Job>("jobs")].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return page(items, query);
});

route("GET", "/jobs/:id", ({ params }) => {
  tick();
  const j = col<Job>("jobs").find((x) => x.id === params.id);
  if (!j) throw fail(404, "not_found", "Job not found.");
  return jobDetail(j);
});

route("POST", "/jobs/:id/revisions", ({ params, body }) => {
  const j = col<Job>("jobs").find((x) => x.id === params.id);
  if (!j) throw fail(404, "not_found", "Job not found.");
  const input = body as CreateRevisionInput;
  if (!input.instruction?.trim())
    throw fail(400, "input.invalid", "Describe what needs to change.");
  const list = (revisionsOf[j.id] ??= []);
  list.unshift({
    id: uid(),
    version: "v" + (j.revisionNo + 1),
    instruction: input.instruction.trim(),
    author: ME.name,
    at: nowIso(),
    status: "Pending",
  });
  Object.assign(j, {
    status: "queued",
    revisionNo: j.revisionNo + 1,
    progress: Math.min(j.progress, 0.3),
    currentStep: "Queued · revision",
    updatedAt: nowIso(),
  });
  return jobDetail(j);
});

route("POST", "/jobs/:id:retry", ({ params }) => {
  const j = col<Job>("jobs").find((x) => x.id === params.id);
  if (!j) throw fail(404, "not_found", "Job not found.");
  if (j.status !== "failed")
    throw conflict("job.invalid_transition", "Only failed jobs can be retried.");
  Object.assign(j, {
    status: "queued",
    progress: 0,
    errorCode: null,
    errorDetail: null,
    currentStep: "Queued · retry",
    updatedAt: nowIso(),
  });
  return j;
});

route("POST", "/jobs/:id:cancel", ({ params }) => {
  const j = col<Job>("jobs").find((x) => x.id === params.id);
  if (!j) throw fail(404, "not_found", "Job not found.");
  if (!["queued", "running", "paused", "waiting_provider"].includes(j.status))
    throw conflict("job.invalid_transition", "This job is no longer running.");
  Object.assign(j, { status: "canceled", currentStep: "Canceled", updatedAt: nowIso() });
  return j;
});

route("POST", "/jobs", ({ body }) => {
  const input = body as { type: JobType; shortId?: string };
  const short = input.shortId
    ? col<Short>("shorts").find((s) => s.id === input.shortId)
    : undefined;
  const id = `JOB-${nextSeq("job")}`;
  const job: Job = {
    id,
    displayId: id,
    type: input.type,
    status: "queued",
    shortId: short?.id ?? null,
    shortTitle: short?.title ?? null,
    platforms: short?.platforms ?? [],
    currentStep: "Queued",
    progress: 0,
    revisionNo: 1,
    costUsd: 0,
    errorCode: null,
    errorDetail: null,
    requestedBy: "user",
    updatedAt: nowIso(),
  };
  col<Job>("jobs").unshift(job);
  return job;
});

/** Running jobs creep forward each time they are read, so the Jobs page shows motion without a worker. */
function tick() {
  const last = (state.lastTick as number | undefined) ?? Date.now();
  const steps = Math.floor((Date.now() - last) / 4000);
  if (steps < 1 && state.lastTick) return;
  state.lastTick = Date.now();
  for (const j of col<Job>("jobs")) {
    if (
      j.status === "queued" &&
      Math.random() < 0.15 &&
      col<Job>("jobs").filter((x) => x.status === "running").length < 3
    ) {
      j.status = "running";
      j.currentStep = "Render · mulai";
    }
    if (j.status !== "running") continue;
    j.progress = Math.min(1, j.progress + 0.02 * Math.max(1, steps));
    if (j.progress >= 1) {
      j.status = "done";
      j.currentStep = "Done";
    }
    j.updatedAt = nowIso();
  }
}

export const newId = uid;

const revisionsOf: Record<string, JobRevision[]> = {
  "JOB-1042": [
    {
      id: "r2",
      version: "v2",
      instruction: "Redo shot 12: the lid closes too fast. Slow it to 1.2 seconds.",
      author: "Arya",
      at: minutesAgo(40),
      status: "Applied",
    },
    {
      id: "r1",
      version: "v1",
      instruction: "Turn the hook into a question.",
      author: "Dewi",
      at: minutesAgo(65),
      status: "Applied",
    },
    {
      id: "r0",
      version: "v0",
      instruction: "First version created from the Script Studio brief.",
      author: "Agent",
      at: minutesAgo(80),
      status: "Original",
    },
  ],
};

const STEPS: [string, string, string][] = [
  [
    "Script",
    'Claude wrote 142 words. Hook: "Your snake is not bored, the lid is the problem."',
    "0:41",
  ],
  ["Voice-over", "ElevenLabs · Rina, warm. 48 seconds.", "0:22"],
  ["Scenes and shots", "14 shots. 3D set built from code, 9:16.", "1:10"],
  ["Render", "1080×1920 · 30 fps", "2:04"],
  ["Caption", "Auto captions in EN and ID, burned into the video", ""],
  ["Publish", "At the scheduled time. Synced to Google Calendar.", ""],
];

function jobDetail(j: Job): JobDetail {
  const cur =
    j.status === "done"
      ? 6
      : j.status === "waiting_approval"
        ? 5
        : j.progress < 0.2
          ? 0
          : j.progress < 0.35
            ? 1
            : j.progress < 0.5
              ? 2
              : j.progress < 0.9
                ? 3
                : 4;
  const shot = Math.max(1, Math.min(14, Math.round(j.progress * 14)));
  const steps: JobStep[] = STEPS.map(([name, detail, duration], k) => {
    const done = k < cur;
    const now = k === cur && j.status !== "done";
    const status = done
      ? "done"
      : now
        ? j.status === "failed"
          ? "failed"
          : j.status === "waiting_approval"
            ? "waiting"
            : j.status === "queued"
              ? "pending"
              : "running"
        : "pending";
    return {
      name,
      status,
      detail: k === 3 && now ? `Shot ${shot} of 14 · 1080×1920 · 30 fps` : detail,
      duration: done ? duration : null,
    };
  });
  return {
    ...j,
    owner: "booq owner",
    createdAt: minutesAgo(90),
    shotCount: 14,
    currentShot: shot,
    steps,
    revisions: revisionsOf[j.id] ?? [],
    log: [
      { at: j.updatedAt, text: j.currentStep ?? "" },
      { at: minutesAgo(8), text: "Voice-over disetujui" },
      { at: minutesAgo(16), text: `Script v${j.revisionNo} ditulis Claude` },
      { at: minutesAgo(22), text: "Job created from the pipeline" },
    ],
  };
}

const SCRIPT_108: ScriptBeat[] = [
  { kind: "Hook", at: "0:00", text: "Your snake is not bored. The lid is the problem." },
  {
    kind: "Beat",
    at: "0:04",
    text: "Corn snakes are escape artists. A sliding glass lid with a 1 cm gap is enough for an adult to push through.",
  },
  {
    kind: "Beat",
    at: "0:14",
    text: "The fix: a locking lid, two hides (one warm, one cool), and a branch to climb at night.",
  },
  {
    kind: "Beat",
    at: "0:26",
    text: "Keep the warm side at 28 °C and check it with a probe thermometer, not a stick-on one.",
  },
  {
    kind: "CTA",
    at: "0:36",
    text: "Follow for part two: feeding a corn snake in the first month.",
  },
];

export function scriptFor(s: Short): ScriptBeat[] {
  if (s.stage === "Ideas") return [];
  if (s.id === "S-108") return SCRIPT_108;
  return [
    { kind: "Hook", at: "0:00", text: `${s.title}? This is what owners often miss.` },
    {
      kind: "Beat",
      at: "0:05",
      text: `The first thing to check for ${(s.series ?? "this topic").toLowerCase()} is the home setup.`,
    },
    { kind: "Beat", at: "0:15", text: "Then fix the one habit behind most of the problems." },
    { kind: "CTA", at: "0:26", text: "Follow for part two." },
  ];
}

function shortDetail(s: Short): ShortDetail {
  const job = s.currentJobId
    ? (col<Job>("jobs").find((j) => j.id === s.currentJobId) ?? null)
    : null;
  const published = s.stage === "Published";
  return {
    ...s,
    job,
    script: scriptFor(s),
    posts: postsForShort(s.id),
    activity: [
      { at: s.updatedAt, text: `Stage: ${s.stage}` },
      { at: minutesAgo(600), text: "Short created" },
    ],
    views: published ? 40_000 + (s.id.charCodeAt(s.id.length - 1) % 9) * 60_000 : null,
    engagement: published ? 3 + (s.id.charCodeAt(s.id.length - 1) % 6) : null,
  };
}
