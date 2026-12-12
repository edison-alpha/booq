import type {
  Asset,
  AudioPlan,
  Camera,
  CreateReferenceInput,
  CreateSfxInput,
  Reference,
  ScriptBeat,
  ProducePlan,
  Short,
  Storyboard,
  StoryboardPanel,
  UpdateAudioInput,
  VideoEngine,
  Voice,
} from "@/lib/api/types";
import { CAMERAS, VIDEO_ENGINES } from "@/lib/api/types";
import { col, conflict, fail, nextSeq, nowIso, route, uid } from "./core";
import { scriptFor } from "./shorts-jobs";

/**
 * Studio mock: storyboard review, references, voice, dubbing and sound effects.
 * Paths mirror PRD section 8B so the real backend can replace this file.
 */

const notFound = (what: string) => fail(404, "not_found", `${what} was not found.`);

/** PRD 8B: about 2.5 spoken words per second for Indonesian. */
const WORDS_PER_SEC = 2.5;

const VOICES: Voice[] = [
  {
    id: "el-rina",
    name: "Rina",
    provider: "elevenlabs",
    style: "Warm",
    languages: ["Indonesian", "English"],
  },
  {
    id: "el-dimas",
    name: "Dimas",
    provider: "elevenlabs",
    style: "Calm, low",
    languages: ["Indonesian", "English", "Japanese", "Spanish"],
  },
  {
    id: "free-id",
    name: "Free voice, Indonesian",
    provider: "free",
    style: "Open-source TTS",
    languages: ["Indonesian"],
  },
  {
    id: "free-en",
    name: "Free voice, English",
    provider: "free",
    style: "Open-source TTS",
    languages: ["English"],
  },
];

function shortOf(id: string): Short {
  const s = col<Short>("shorts").find((x) => x.id === id);
  if (!s) throw notFound("Short");
  return s;
}

/* ---------- storyboard ---------- */

const boards = () => col<Storyboard>("storyboards");

function boardOf(shortId: string): Storyboard {
  shortOf(shortId);
  let b = boards().find((x) => x.shortId === shortId);
  if (!b) {
    b = { shortId, version: 0, status: "draft", panels: [], notes: [], updatedAt: nowIso() };
    boards().push(b);
  }
  return b;
}

function planPanels(beats: ScriptBeat[]): StoryboardPanel[] {
  return beats.map((beat, i) => {
    const words = beat.text.split(/\s+/).filter(Boolean).length;
    return {
      id: uid(),
      beat: beat.kind,
      narration: beat.text,
      visual: "",
      camera: CAMERAS[i % CAMERAS.length] as Camera,
      durationMs: Math.max(1500, Math.round((words / WORDS_PER_SEC) * 1000)),
      overlayText:
        beat.kind === "Hook" ? (beat.text.split(/(?<=[.!?])\s/)[0] ?? "").slice(0, 48) : "",
      locked: false,
    };
  });
}

function editable(b: Storyboard) {
  if (b.status === "approved")
    throw conflict(
      "storyboard.approved",
      "Approved storyboards are locked. Create a new version to edit.",
    );
}

route("GET", "/shorts/:id/storyboard", ({ params }) => boardOf(params.id));

route("POST", "/shorts/:id/storyboard/generate", ({ params }) => {
  const s = shortOf(params.id);
  const b = boardOf(s.id);
  editable(b);
  const beats = scriptFor(s);
  if (!beats.length)
    throw fail(
      422,
      "storyboard.no_script",
      "Write a script first. A storyboard is planned from its beats.",
    );
  b.panels = planPanels(beats);
  b.version += 1;
  b.status = "draft";
  b.updatedAt = nowIso();
  return b;
});

route("PUT", "/shorts/:id/storyboard", ({ params, body }) => {
  const b = boardOf(params.id);
  editable(b);
  const { panels } = body as { panels: StoryboardPanel[] };
  if (!Array.isArray(panels) || panels.some((p) => !(p.durationMs >= 500)))
    throw fail(400, "input.invalid", "Each panel needs a duration of at least 0.5 seconds.");
  b.panels = panels;
  if (b.status === "in_review") b.status = "draft";
  b.updatedAt = nowIso();
  return b;
});

route("POST", "/shorts/:id/storyboard/submit-review", ({ params }) => {
  const b = boardOf(params.id);
  editable(b);
  if (!b.panels.length)
    throw fail(422, "storyboard.empty", "Add at least one panel before review.");
  const bare = b.panels.findIndex((p) => !p.visual.trim());
  if (bare >= 0)
    throw fail(422, "storyboard.incomplete", `Panel ${bare + 1} has no visual description yet.`);
  b.status = "in_review";
  b.updatedAt = nowIso();
  return b;
});

route("POST", "/shorts/:id/storyboard/approve", ({ params }) => {
  const b = boardOf(params.id);
  if (b.status !== "in_review")
    throw conflict("storyboard.not_in_review", "Only a storyboard in review can be approved.");
  b.status = "approved";
  b.panels = b.panels.map((p) => ({ ...p, locked: true }));
  b.notes.push({ by: "Arya", at: nowIso(), text: "Approved." });
  b.updatedAt = nowIso();
  return b;
});

route("POST", "/shorts/:id/storyboard/new-version", ({ params }) => {
  const b = boardOf(params.id);
  if (b.status !== "approved")
    throw conflict("storyboard.not_approved", "Only an approved storyboard needs a new version.");
  b.version += 1;
  b.status = "draft";
  b.panels = b.panels.map((p) => ({ ...p, locked: false }));
  b.updatedAt = nowIso();
  return b;
});

route("POST", "/shorts/:id/storyboard/notes", ({ params, body }) => {
  const b = boardOf(params.id);
  const text = String((body as { text?: string }).text ?? "").trim();
  if (!text) throw fail(400, "input.invalid", "Write a note first.");
  b.notes.push({ by: "Arya", at: nowIso(), text });
  return b;
});

route("POST", "/shorts/:id/storyboard/panels/:panelId/regenerate", ({ params }) => {
  const b = boardOf(params.id);
  editable(b);
  const p = b.panels.find((x) => x.id === params.panelId);
  if (!p) throw notFound("Panel");
  if (p.locked) throw conflict("panel.locked", "Unlock this panel before regenerating it.");
  p.camera = CAMERAS[(CAMERAS.indexOf(p.camera) + 1) % CAMERAS.length];
  p.visual = "";
  b.updatedAt = nowIso();
  return b;
});

/* ---------- references ---------- */

const refs = () => col<Reference>("references");

route("GET", "/shorts/:id/references", ({ params }) => {
  shortOf(params.id);
  return { data: refs().filter((r) => r.shortId === params.id), nextCursor: null };
});

route("POST", "/shorts/:id/references", ({ params, body }) => {
  const s = shortOf(params.id);
  const v = body as CreateReferenceInput;
  const title = v.title?.trim();
  if (!title) throw fail(400, "input.invalid", "Give the reference a title.");
  if (v.kind === "link") {
    try {
      const u = new URL(v.url ?? "");
      if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("scheme");
    } catch {
      throw fail(400, "input.invalid", "Enter a full link that starts with https://.");
    }
  }
  if (v.kind === "asset") {
    const a = col<Asset>("assets").find((x) => x.id === v.assetId);
    if (!a) throw fail(400, "input.invalid", "Pick an asset from the library.");
    if (!a.usedIn.includes(s.title)) a.usedIn.push(s.title);
  }
  if (v.kind === "note" && !v.note?.trim())
    throw fail(400, "input.invalid", "Write the note text.");
  const r: Reference = {
    id: `R-${uid().slice(0, 6)}`,
    shortId: s.id,
    kind: v.kind,
    title,
    url: v.kind === "link" ? (v.url ?? null) : null,
    assetId: v.kind === "asset" ? (v.assetId ?? null) : null,
    note: v.note?.trim() ?? "",
    panelIds: [],
    createdAt: nowIso(),
  };
  refs().unshift(r);
  return r;
});

route("PATCH", "/references/:id", ({ params, body }) => {
  const r = refs().find((x) => x.id === params.id);
  if (!r) throw notFound("Reference");
  const patch = body as Partial<Pick<Reference, "panelIds" | "note" | "title">>;
  if (patch.panelIds) r.panelIds = patch.panelIds;
  if (patch.note !== undefined) r.note = patch.note;
  if (patch.title?.trim()) r.title = patch.title.trim();
  return r;
});

route("DELETE", "/references/:id", ({ params }) => {
  const list = refs();
  const i = list.findIndex((x) => x.id === params.id);
  if (i < 0) throw notFound("Reference");
  const [r] = list.splice(i, 1);
  if (r.assetId && !list.some((x) => x.assetId === r.assetId && x.shortId === r.shortId)) {
    const a = col<Asset>("assets").find((x) => x.id === r.assetId);
    const title = col<Short>("shorts").find((s) => s.id === r.shortId)?.title;
    if (a && title) a.usedIn = a.usedIn.filter((t) => t !== title);
  }
  return undefined;
});

/* ---------- audio: voice, dubbing, sound effects ---------- */

const plans = () => col<AudioPlan>("audioPlans");

function planOf(shortId: string): AudioPlan {
  shortOf(shortId);
  let p = plans().find((x) => x.shortId === shortId);
  if (!p) {
    p = {
      shortId,
      provider: "elevenlabs",
      voiceId: "el-rina",
      language: "English",
      dub: { enabled: false, language: "Indonesian", provider: "free" },
      sfx: [],
      voiceover: null,
      updatedAt: nowIso(),
    };
    plans().push(p);
  }
  return p;
}

route("GET", "/voices", () => ({ data: VOICES, nextCursor: null }));
route("GET", "/shorts/:id/audio", ({ params }) => planOf(params.id));

route("PUT", "/shorts/:id/audio", ({ params, body }) => {
  const p = planOf(params.id);
  const v = body as UpdateAudioInput;
  const next = { ...p, dub: { ...p.dub, ...v.dub } };
  if (v.provider) next.provider = v.provider;
  if (v.voiceId !== undefined) next.voiceId = v.voiceId;
  if (v.language) next.language = v.language;
  if (next.dub.enabled && next.dub.language === next.language)
    throw fail(400, "input.invalid", "Dubbing needs a different language than the narration.");
  const voice = VOICES.find((x) => x.id === next.voiceId);
  if (!voice || voice.provider !== next.provider || !voice.languages.includes(next.language))
    next.voiceId =
      VOICES.find((x) => x.provider === next.provider && x.languages.includes(next.language))?.id ??
      null;
  Object.assign(p, next, { updatedAt: nowIso() });
  return p;
});

route("POST", "/shorts/:id/audio/sfx", ({ params, body }) => {
  const p = planOf(params.id);
  const v = body as CreateSfxInput;
  if (!v.label?.trim()) throw fail(400, "input.invalid", "Name the sound effect.");
  if (!v.prompt?.trim())
    throw fail(400, "input.invalid", "Describe the sound so ElevenLabs can make it.");
  p.sfx.push({
    id: `SFX-${uid().slice(0, 6)}`,
    label: v.label.trim(),
    prompt: v.prompt.trim(),
    atMs: Math.max(0, v.atMs),
    panelId: v.panelId,
    status: "idea",
    assetId: null,
    error: null,
  });
  return p;
});

route("DELETE", "/shorts/:id/audio/sfx/:cueId", ({ params }) => {
  const p = planOf(params.id);
  const i = p.sfx.findIndex((x) => x.id === params.cueId);
  if (i < 0) throw notFound("Sound effect");
  p.sfx.splice(i, 1);
  return p;
});

route("POST", "/shorts/:id/audio/sfx/:cueId/generate", ({ params }) => {
  const s = shortOf(params.id);
  const p = planOf(s.id);
  const cue = p.sfx.find((x) => x.id === params.cueId);
  if (!cue) throw notFound("Sound effect");
  const asset: Asset = {
    id: `F-${nextSeq("asset")}`,
    name: `${cue.label}.mp3`,
    kind: "Audio",
    size: "180 KB",
    meta: "Sound effect, ElevenLabs",
    duration: "0:02",
    folder: "Sound effects",
    createdAt: nowIso(),
    usedIn: [s.title],
  };
  col<Asset>("assets").unshift(asset);
  cue.status = "ready";
  cue.assetId = asset.id;
  cue.error = null;
  return p;
});

/* ---------- produce ---------- */

const produce = () => col<ProducePlan>("producePlans");

function produceOf(shortId: string): ProducePlan {
  shortOf(shortId);
  let p = produce().find((x) => x.shortId === shortId);
  if (!p) {
    p = { shortId, engine: "slides", imageModel: "" };
    produce().push(p);
  }
  return p;
}

route("GET", "/shorts/:id/produce", ({ params }) => produceOf(params.id));
route("PUT", "/shorts/:id/produce", ({ params, body }) => {
  const p = produceOf(params.id);
  const engine = (body as Partial<ProducePlan>).engine;
  if (!VIDEO_ENGINES.some((e) => e.id === engine))
    throw fail(400, "input.invalid", "Pick one of the listed video engines.");
  p.engine = engine as VideoEngine;
  return p;
});
