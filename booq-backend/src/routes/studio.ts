import type { AnyElysia } from "elysia";
import { z } from "zod";
import type { AudioLanguage, AudioPlan, Camera, ReviewStatus, ScriptBeat, SfxCue, Storyboard, StoryboardPanel, VideoEngine } from "@booq/api-types";
import { AUDIO_LANGUAGES, CAMERAS, VIDEO_ENGINES, VOICE_PROVIDERS } from "@booq/api-types";
import { AppError, conflict, invalid, notFound } from "../lib/errors.ts";
import { iso, newId, noContent, parse } from "../lib/http.ts";
import { aiReady } from "../lib/ai/claude.ts";
import { withAi } from "../lib/ai/choice.ts";
import { listVoices, soundEffect } from "../lib/ai/speech.ts";
import { WORDS_PER_SEC, planStoryboard, replanPanel } from "../lib/ai/tasks.ts";
import { saveFile, sizeLabel } from "../lib/storage.ts";
import { ensureVoiceover, voiceHash, type StoredVoice } from "../lib/voiceover.ts";
import { accountsByProvider, endpointConfig } from "../lib/hermes.ts";
import { imagePrompt, makeImage } from "../lib/images.ts";
import { guarded, json, one, ownShort, q } from "./kit.ts";
import { latestScript } from "./shorts.ts";

type BoardRow = { short_id: string; version: number; status: ReviewStatus; panels: StoryboardPanel[]; notes: Storyboard["notes"]; updated_at: Date };

const boardDto = (r: BoardRow): Storyboard => ({
  shortId: r.short_id,
  version: r.version,
  status: r.status,
  panels: r.panels,
  notes: r.notes,
  updatedAt: iso(r.updated_at),
});

async function boardOf(shortId: string): Promise<Storyboard> {
  await q("insert into storyboards (short_id) values ($1) on conflict do nothing", [shortId]);
  return boardDto(await one<BoardRow>("select * from storyboards where short_id = $1", [shortId], "Storyboard"));
}

async function saveBoard(b: Storyboard): Promise<Storyboard> {
  await q("update storyboards set version = $2, status = $3, panels = $4::jsonb, notes = $5::jsonb, updated_at = now() where short_id = $1", [
    b.shortId,
    b.version,
    b.status,
    json(b.panels),
    json(b.notes),
  ]);
  return boardOf(b.shortId);
}

/** Pictures being made right now, per short, so the page can show progress and reload without losing it. */
type PictureRun = { running: boolean; pending: Set<string>; done: number; total: number; error: string | null };
const pictureRuns = new Map<string, PictureRun>();
const boardLocks = new Map<string, Promise<unknown>>();

/** Two pictures finishing together must not overwrite each other's panel, so board changes go through one queue per short. */
function withBoardLock<T>(shortId: string, fn: () => Promise<T>): Promise<T> {
  const next = (boardLocks.get(shortId) ?? Promise.resolve()).then(fn, fn);
  boardLocks.set(shortId, next.catch(() => undefined));
  return next;
}

async function makePanelPicture(s: { id: string; title: string }, workspaceId: string, userId: string, panel: StoryboardPanel, model: string) {
  const bytes = await makeImage(model, imagePrompt(panel.visual || panel.narration), { workspaceId });
  const file = await saveFile(bytes, "png");
  const assetId = newId();
  await q(
    "insert into assets (id, workspace_id, name, kind, size_label, meta, duration, folder, storage_key, mime, size_bytes, created_by) values ($1,$2,$3,'Image',$4,'Storyboard picture',null,'Storyboard',$5,'image/png',$6,$7)",
    [assetId, workspaceId, `${s.title} panel.png`, sizeLabel(file.size), file.key, file.size, userId],
  );
  await q("insert into asset_usages (asset_id, short_id, role) values ($1,$2,'storyboard') on conflict do nothing", [assetId, s.id]);
  await withBoardLock(s.id, async () => {
    const board = await boardOf(s.id);
    if (!board.panels.some((x) => x.id === panel.id)) return;
    await saveBoard({ ...board, panels: board.panels.map((x) => (x.id === panel.id ? { ...x, keyframeAssetId: assetId } : x)) });
  });
}

/** Starts making every missing picture in the background, three at a time. Does nothing when a run is going or every panel has one. */
function startPictures(s: { id: string; title: string }, workspaceId: string, userId: string, board: Storyboard, model: string) {
  if (pictureRuns.get(s.id)?.running) return;
  const todo = board.panels.filter((p) => !p.keyframeAssetId);
  if (!todo.length) return;
  const run: PictureRun = { running: true, pending: new Set(todo.map((p) => p.id)), done: 0, total: todo.length, error: null };
  pictureRuns.set(s.id, run);
  void (async () => {
    const queue = [...todo];
    const worker = async () => {
      for (let p = queue.shift(); p && !run.error; p = queue.shift()) {
        try {
          await makePanelPicture(s, workspaceId, userId, p, model);
          run.done++;
        } catch (e) {
          run.error = e instanceof Error ? e.message : "A picture could not be made.";
        } finally {
          run.pending.delete(p.id);
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    run.pending.clear();
    run.running = false;
  })();
}

/** The image model a short uses: the one saved on its produce plan, otherwise ChatGPT (Codex) image generation when it is signed in. */
async function defaultImageModel(shortId: string): Promise<string> {
  const [plan] = await q<{ image_model: string }>("select image_model from produce_plans where short_id = $1", [shortId]);
  if (plan?.image_model.trim()) return plan.image_model.trim();
  const codex = ((await accountsByProvider()).get("openai-codex") ?? []).some((x) => !x.problem);
  return codex ? "hermes:openai-codex" : "";
}

function pictureStatus(shortId: string) {
  const r = pictureRuns.get(shortId);
  return { running: Boolean(r?.running || r?.pending.size), pending: [...(r?.pending ?? [])], done: r?.done ?? 0, total: r?.total ?? 0, error: r?.error ?? null };
}

function editable(b: Storyboard) {
  if (b.status === "approved") throw conflict("storyboard.approved", "Approved storyboards are locked. Create a new version to edit.");
}

/** Without Claude the panels still follow the script, one per beat, with the visuals left for a person to write. */
function plainPanels(beats: ScriptBeat[]): StoryboardPanel[] {
  return beats.map((beat, i) => {
    const words = beat.text.split(/\s+/).filter(Boolean).length;
    return {
      id: newId(),
      beat: beat.kind,
      narration: beat.text,
      visual: "",
      camera: CAMERAS[i % CAMERAS.length] as Camera,
      durationMs: Math.max(1500, Math.round((words / WORDS_PER_SEC) * 1000)),
      overlayText: beat.kind === "Hook" ? (beat.text.split(/(?<=[.!?])\s/)[0] ?? "").slice(0, 48) : "",
      locked: false,
    };
  });
}

const Panel = z.object({
  id: z.string(),
  beat: z.enum(["Hook", "Beat", "CTA"]),
  narration: z.string(),
  visual: z.string(),
  camera: z.enum(CAMERAS),
  durationMs: z.number().min(500, "Each panel needs a duration of at least 0.5 seconds."),
  overlayText: z.string(),
  locked: z.boolean(),
  keyframeAssetId: z.string().nullable().optional(),
});

async function referenceTexts(shortId: string) {
  const rows = await q<{ title: string; note: string; url: string | null }>("select title, note, url from short_references where short_id = $1 order by created_at", [shortId]);
  return rows.map((r) => [r.title, r.note, r.url].filter(Boolean).join(" - "));
}

/* ---------- audio ---------- */

type AudioData = Omit<AudioPlan, "shortId" | "updatedAt" | "voiceover"> & { voiceover?: StoredVoice };

const DEFAULT_AUDIO: AudioData = {
  provider: "free",
  voiceId: null,
  language: "English",
  dub: { enabled: false, language: "Indonesian", provider: "free" },
  sfx: [],
};

async function audioOf(shortId: string): Promise<AudioPlan> {
  await q("insert into audio_plans (short_id, data) values ($1, $2::jsonb) on conflict do nothing", [shortId, json(DEFAULT_AUDIO)]);
  const r = await one<{ data: AudioData; updated_at: Date }>("select data, updated_at from audio_plans where short_id = $1", [shortId], "Audio plan");
  const { voiceover: saved, ...rest } = r.data;
  let voiceover: AudioPlan["voiceover"] = null;
  if (saved) {
    const [a] = await q<{ duration: string | null }>("select duration from assets where id = $1 and storage_key is not null", [saved.assetId]);
    if (a) voiceover = { assetId: saved.assetId, duration: a.duration, current: saved.hash === (await voiceHash(shortId, rest.voiceId, rest.language)) };
  }
  return { shortId, ...rest, voiceover, updatedAt: iso(r.updated_at) };
}

async function saveAudio(p: AudioPlan): Promise<AudioPlan> {
  const { shortId, updatedAt: _u, voiceover: _v, ...data } = p;
  const [prev] = await q<{ data: AudioData }>("select data from audio_plans where short_id = $1", [shortId]);
  await q("update audio_plans set data = $2::jsonb, updated_at = now() where short_id = $1", [shortId, json({ ...data, ...(prev?.data.voiceover ? { voiceover: prev.data.voiceover } : {}) })]);
  return audioOf(shortId);
}

/** Makes one sound effect with ElevenLabs and keeps the result, or the reason it failed, on the cue. */
async function makeSfx(shortId: string, workspaceId: string, userId: string, cueId: string, rethrow: boolean): Promise<AudioPlan> {
  const first = await audioOf(shortId);
  const cue = first.sfx.find((x) => x.id === cueId);
  if (!cue) throw notFound("Sound effect");
  const put = async (patch: Partial<SfxCue>) => {
    const cur = await audioOf(shortId);
    return saveAudio({ ...cur, sfx: cur.sfx.map((x) => (x.id === cue.id ? { ...x, ...patch } : x)) });
  };
  try {
    const out = await soundEffect({ workspaceId, purpose: "sfx" }, cue.prompt);
    const file = await saveFile(out.bytes, out.ext);
    const assetId = newId();
    await q(
      "insert into assets (id, workspace_id, name, kind, size_label, meta, duration, folder, storage_key, mime, size_bytes, created_by) values ($1,$2,$3,'Audio',$4,'Sound effect, ElevenLabs',null,'Sound effects',$5,'audio/mpeg',$6,$7)",
      [assetId, workspaceId, `${cue.label}.${out.ext}`, sizeLabel(file.size), file.key, file.size, userId],
    );
    await q("insert into asset_usages (asset_id, short_id, role) values ($1,$2,'sfx') on conflict do nothing", [assetId, shortId]);
    return await put({ status: "ready", assetId, error: null });
  } catch (e) {
    const plan = await put({ status: "failed", error: (e as Error).message });
    if (rethrow) throw e;
    return plan;
  }
}

export function studioRoutes(app: AnyElysia) {
  /* ---------- storyboard ---------- */
  app.get("/shorts/:id/storyboard", guarded(async ({ params }, a) => {
    await ownShort(params.id, a.workspaceId);
    return boardOf(params.id);
  }));

  app.post(
    "/shorts/:id/storyboard/generate",
    guarded(
      async ({ params, body }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        const ai = parse(z.object({ ai: z.string().optional() }), body ?? {}).ai;
        const b = await boardOf(s.id);
        editable(b);
        const script = await latestScript(s.id);
        if (!script?.beats.length) throw new AppError(422, "storyboard.no_script", "Write a script first. A storyboard is planned from its beats.");
        const refs = await referenceTexts(s.id);
        const panels = aiReady()
          ? await withAi(ai, () => planStoryboard({ workspaceId: a.workspaceId }, { beats: script.beats, lengthSec: s.length_sec, references: refs }))
          : plainPanels(script.beats);
        const saved = await saveBoard({ ...b, panels, version: b.version + 1, status: "draft" });
        // The pictures are part of the storyboard, so they start right away with the default image model.
        const model = await defaultImageModel(s.id);
        if (model) {
          await q("insert into produce_plans (short_id, image_model) values ($1,$2) on conflict (short_id) do update set image_model = case when produce_plans.image_model = '' then excluded.image_model else produce_plans.image_model end", [s.id, model]);
          startPictures(s, a.workspaceId, a.user.id, saved, model);
        }
        return saved;
      },
      "Editor",
      "plan storyboards",
    ),
  );

  app.put(
    "/shorts/:id/storyboard",
    guarded(
      async ({ params, body }, a) => {
        await ownShort(params.id, a.workspaceId);
        const b = await boardOf(params.id);
        editable(b);
        const v = parse(z.object({ panels: z.array(Panel) }), body);
        return saveBoard({ ...b, panels: v.panels, status: b.status === "in_review" ? "draft" : b.status });
      },
      "Editor",
      "edit storyboards",
    ),
  );

  app.post(
    "/shorts/:id/storyboard/submit-review",
    guarded(
      async ({ params }, a) => {
        await ownShort(params.id, a.workspaceId);
        const b = await boardOf(params.id);
        editable(b);
        if (!b.panels.length) throw new AppError(422, "storyboard.empty", "Add at least one panel before review.");
        const bare = b.panels.findIndex((p) => !p.visual.trim());
        if (bare >= 0) throw new AppError(422, "storyboard.incomplete", `Panel ${bare + 1} has no visual description yet.`);
        const bald = b.panels.findIndex((p) => !p.keyframeAssetId);
        if (bald >= 0) throw new AppError(422, "storyboard.no_pictures", `Panel ${bald + 1} has no picture yet. Make one or choose one, so the story can be seen before anything is rendered.`);
        return saveBoard({ ...b, status: "in_review" });
      },
      "Editor",
      "submit storyboards",
    ),
  );

  app.post(
    "/shorts/:id/storyboard/approve",
    guarded(
      async ({ params }, a) => {
        await ownShort(params.id, a.workspaceId);
        const b = await boardOf(params.id);
        if (b.status !== "in_review") throw conflict("storyboard.not_in_review", "Only a storyboard in review can be approved.");
        return saveBoard({
          ...b,
          status: "approved",
          panels: b.panels.map((p) => ({ ...p, locked: true })),
          notes: [...b.notes, { by: a.user.name, at: new Date().toISOString(), text: "Approved." }],
        });
      },
      "Admin",
      "approve storyboards",
    ),
  );

  app.post(
    "/shorts/:id/storyboard/new-version",
    guarded(
      async ({ params }, a) => {
        await ownShort(params.id, a.workspaceId);
        const b = await boardOf(params.id);
        if (b.status !== "approved") throw conflict("storyboard.not_approved", "Only an approved storyboard needs a new version.");
        return saveBoard({ ...b, version: b.version + 1, status: "draft", panels: b.panels.map((p) => ({ ...p, locked: false })) });
      },
      "Editor",
      "version storyboards",
    ),
  );

  app.post(
    "/shorts/:id/storyboard/notes",
    guarded(async ({ params, body }, a) => {
      await ownShort(params.id, a.workspaceId);
      const v = parse(z.object({ text: z.string().trim().min(1, "Write a note first.") }), body);
      const b = await boardOf(params.id);
      return saveBoard({ ...b, notes: [...b.notes, { by: a.user.name, at: new Date().toISOString(), text: v.text }] });
    }),
  );

  app.post(
    "/shorts/:id/storyboard/panels/:panelId/regenerate",
    guarded(
      async ({ params, body }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        const ai = parse(z.object({ ai: z.string().optional() }), body ?? {}).ai;
        const b = await boardOf(s.id);
        editable(b);
        const p = b.panels.find((x) => x.id === params.panelId);
        if (!p) throw notFound("Panel");
        if (p.locked) throw conflict("panel.locked", "Unlock this panel before regenerating it.");
        const next = aiReady()
          ? await withAi(ai, async () => replanPanel({ workspaceId: a.workspaceId }, p, { lengthSec: s.length_sec, references: await referenceTexts(s.id) }))
          : { camera: CAMERAS[(CAMERAS.indexOf(p.camera) + 1) % CAMERAS.length] as Camera, visual: "", durationMs: p.durationMs, overlayText: p.overlayText };
        return saveBoard({ ...b, panels: b.panels.map((x) => (x.id === p.id ? { ...x, ...next } : x)) });
      },
      "Editor",
      "regenerate panels",
    ),
  );

  /* ---------- references ---------- */
  const refDto = (r: Record<string, any>) => ({
    id: r.id,
    shortId: r.short_id,
    kind: r.kind,
    title: r.title,
    url: r.url ?? null,
    assetId: r.asset_id ?? null,
    note: r.note ?? "",
    panelIds: r.panel_ids ?? [],
    createdAt: iso(r.created_at),
  });

  app.get("/shorts/:id/references", guarded(async ({ params }, a) => {
    await ownShort(params.id, a.workspaceId);
    const rows = await q("select * from short_references where short_id = $1 order by created_at desc", [params.id]);
    return { data: rows.map(refDto), nextCursor: null };
  }));

  const RefIn = z.object({
    kind: z.enum(["link", "asset", "note"]),
    title: z.string().trim().min(1, "Give the reference a title."),
    url: z.string().optional(),
    assetId: z.string().optional(),
    note: z.string().optional(),
  });

  app.post(
    "/shorts/:id/references",
    guarded(
      async ({ params, body }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        const v = parse(RefIn, body);
        if (v.kind === "link") {
          try {
            const u = new URL(v.url ?? "");
            if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("scheme");
          } catch {
            throw invalid("Enter a full link that starts with https://.");
          }
        }
        if (v.kind === "asset") {
          const [asset] = await q("select id from assets where id = $1 and workspace_id = $2", [v.assetId ?? "", a.workspaceId]);
          if (!asset) throw invalid("Pick an asset from the library.");
          await q("insert into asset_usages (asset_id, short_id, role) values ($1,$2,'reference') on conflict do nothing", [v.assetId, s.id]);
        }
        if (v.kind === "note" && !v.note?.trim()) throw invalid("Write the note text.");
        const id = newId();
        await q("insert into short_references (id, short_id, kind, title, url, asset_id, note) values ($1,$2,$3,$4,$5,$6,$7)", [
          id,
          s.id,
          v.kind,
          v.title,
          v.kind === "link" ? v.url : null,
          v.kind === "asset" ? v.assetId : null,
          v.note?.trim() ?? "",
        ]);
        return refDto(await one("select * from short_references where id = $1", [id], "Reference"));
      },
      "Editor",
      "add references",
    ),
  );

  const ownRef = (id: string, workspaceId: string) =>
    one("select r.* from short_references r join shorts s on s.id = r.short_id where r.id = $1 and s.workspace_id = $2", [id, workspaceId], "Reference");

  app.patch(
    "/references/:id",
    guarded(
      async ({ params, body }, a) => {
        const r = await ownRef(params.id, a.workspaceId);
        const v = parse(z.object({ panelIds: z.array(z.string()).optional(), note: z.string().optional(), title: z.string().optional() }), body);
        await q("update short_references set panel_ids = $2::jsonb, note = $3, title = $4 where id = $1", [
          r.id,
          json(v.panelIds ?? r.panel_ids),
          v.note ?? r.note,
          v.title?.trim() || r.title,
        ]);
        return refDto(await one("select * from short_references where id = $1", [r.id], "Reference"));
      },
      "Editor",
      "edit references",
    ),
  );

  app.delete(
    "/references/:id",
    guarded(
      async ({ params }, a) => {
        const r = await ownRef(params.id, a.workspaceId);
        await q("delete from short_references where id = $1", [r.id]);
        if (r.asset_id) {
          const [still] = await q("select 1 from short_references where short_id = $1 and asset_id = $2", [r.short_id, r.asset_id]);
          if (!still) await q("delete from asset_usages where asset_id = $1 and short_id = $2 and role = 'reference'", [r.asset_id, r.short_id]);
        }
        return noContent();
      },
      "Editor",
      "remove references",
    ),
  );

  /* ---------- audio ---------- */
  app.get("/voices", guarded(async () => ({ data: await listVoices(), nextCursor: null })));

  app.get("/shorts/:id/audio", guarded(async ({ params }, a) => {
    await ownShort(params.id, a.workspaceId);
    return audioOf(params.id);
  }));

  const AudioIn = z.object({
    provider: z.enum(VOICE_PROVIDERS).optional(),
    voiceId: z.string().nullable().optional(),
    language: z.enum(AUDIO_LANGUAGES).optional(),
    dub: z.object({ enabled: z.boolean().optional(), language: z.enum(AUDIO_LANGUAGES).optional(), provider: z.enum(VOICE_PROVIDERS).optional() }).optional(),
  });

  app.put(
    "/shorts/:id/audio",
    guarded(
      async ({ params, body }, a) => {
        await ownShort(params.id, a.workspaceId);
        const p = await audioOf(params.id);
        const v = parse(AudioIn, body);
        const next: AudioPlan = { ...p, dub: { ...p.dub, ...v.dub } };
        if (v.provider) next.provider = v.provider;
        if (v.voiceId !== undefined) next.voiceId = v.voiceId;
        if (v.language) next.language = v.language;
        if (next.dub.enabled && next.dub.language === next.language) throw invalid("Dubbing needs a different language than the narration.");
        const voices = await listVoices();
        const ok = voices.find((x) => x.id === next.voiceId);
        if (!ok || ok.provider !== next.provider || !ok.languages.includes(next.language as AudioLanguage)) {
          next.voiceId = voices.find((x) => x.provider === next.provider && x.languages.includes(next.language as AudioLanguage))?.id ?? null;
        }
        return saveAudio(next);
      },
      "Editor",
      "change audio",
    ),
  );

  app.post(
    "/shorts/:id/audio/sfx",
    guarded(
      async ({ params, body }, a) => {
        await ownShort(params.id, a.workspaceId);
        const v = parse(
          z.object({
            label: z.string().trim().min(1, "Name the sound effect."),
            prompt: z.string().trim().min(1, "Describe the sound so ElevenLabs can make it."),
            atMs: z.number().default(0),
            panelId: z.string().nullable().default(null),
          }),
          body,
        );
        const p = await audioOf(params.id);
        const cue: SfxCue = { id: `SFX-${newId().slice(0, 6)}`, label: v.label, prompt: v.prompt, atMs: Math.max(0, v.atMs), panelId: v.panelId, status: "idea", assetId: null, error: null };
        return saveAudio({ ...p, sfx: [...p.sfx, cue] });
      },
      "Editor",
      "add sound effects",
    ),
  );

  app.delete(
    "/shorts/:id/audio/sfx/:cueId",
    guarded(
      async ({ params }, a) => {
        await ownShort(params.id, a.workspaceId);
        const p = await audioOf(params.id);
        if (!p.sfx.some((x) => x.id === params.cueId)) throw notFound("Sound effect");
        return saveAudio({ ...p, sfx: p.sfx.filter((x) => x.id !== params.cueId) });
      },
      "Editor",
      "remove sound effects",
    ),
  );

  app.post(
    "/shorts/:id/audio/sfx/:cueId/generate",
    guarded(
      async ({ params }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        return makeSfx(s.id, a.workspaceId, a.user.id, params.cueId, true);
      },
      "Editor",
      "generate sound effects",
    ),
  );

  /** Makes a picture for one panel with the connected image model, so the story can be checked before any video is rendered. */
  app.post(
    "/shorts/:id/storyboard/panels/:panelId/keyframe",
    guarded(
      async ({ params, body }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        const v = parse(z.object({ model: z.string().trim().max(120).optional() }), body ?? {});
        const board = await boardOf(s.id);
        editable(board);
        const panel = board.panels.find((x) => x.id === params.panelId);
        if (!panel) throw notFound("Panel");
        await q("insert into produce_plans (short_id) values ($1) on conflict do nothing", [s.id]);
        if (v.model) await q("update produce_plans set image_model = $2 where short_id = $1", [s.id, v.model]);
        const [plan] = await q<{ image_model: string }>("select image_model from produce_plans where short_id = $1", [s.id]);
        const model = plan?.image_model.trim() || (await defaultImageModel(s.id));
        if (!model) throw invalid("Enter the image model name first.");
        const run = pictureRuns.get(s.id) ?? { running: false, pending: new Set<string>(), done: 0, total: 0, error: null };
        pictureRuns.set(s.id, run);
        run.pending.add(panel.id);
        try {
          await makePanelPicture(s, a.workspaceId, a.user.id, panel, model);
        } finally {
          run.pending.delete(panel.id);
        }
        return boardOf(s.id);
      },
      "Editor",
      "make storyboard pictures",
    ),
  );

  /** Starts making every missing picture in the background. The page follows progress with the status route. */
  app.post(
    "/shorts/:id/storyboard/keyframes/all",
    guarded(
      async ({ params, body }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        const v = parse(z.object({ model: z.string().trim().max(120).optional() }), body ?? {});
        const board = await boardOf(s.id);
        editable(board);
        await q("insert into produce_plans (short_id) values ($1) on conflict do nothing", [s.id]);
        if (v.model) await q("update produce_plans set image_model = $2 where short_id = $1", [s.id, v.model]);
        const [plan] = await q<{ image_model: string }>("select image_model from produce_plans where short_id = $1", [s.id]);
        const model = plan?.image_model.trim() || (await defaultImageModel(s.id));
        if (!model) throw invalid("Choose an image model first.");
        startPictures(s, a.workspaceId, a.user.id, board, model);
        return pictureStatus(s.id);
      },
      "Editor",
      "make storyboard pictures",
    ),
  );

  app.get(
    "/shorts/:id/storyboard/keyframes/status",
    guarded(async ({ params }, a) => {
      const s = await ownShort(params.id, a.workspaceId);
      return pictureStatus(s.id);
    }),
  );

  /** Uses a picture that is already in Assets for one panel. */
  app.put(
    "/shorts/:id/storyboard/panels/:panelId/keyframe",
    guarded(
      async ({ params, body }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        const v = parse(z.object({ assetId: z.string().min(1, "Choose a picture.") }), body);
        const board = await boardOf(s.id);
        editable(board);
        if (!board.panels.some((x) => x.id === params.panelId)) throw notFound("Panel");
        const [asset] = await q<{ kind: string; storage_key: string | null }>("select kind, storage_key from assets where id = $1 and workspace_id = $2", [v.assetId, a.workspaceId]);
        if (!asset || asset.kind !== "Image" || !asset.storage_key) throw invalid("Choose an image that is stored in Assets.");
        await q("insert into asset_usages (asset_id, short_id, role) values ($1,$2,'storyboard') on conflict do nothing", [v.assetId, s.id]);
        return saveBoard({ ...board, panels: board.panels.map((x) => (x.id === params.panelId ? { ...x, keyframeAssetId: v.assetId } : x)) });
      },
      "Editor",
      "choose storyboard pictures",
    ),
  );

  /** The models the connected endpoint serves, with the ones that look like image models first. */
  app.get(
    "/images/models",
    guarded(async () => {
      const codex = ((await accountsByProvider()).get("openai-codex") ?? []).some((x) => !x.problem);
      const own: { id: string; label: string; likely: boolean }[] = codex ? [{ id: "hermes:openai-codex", label: "ChatGPT (Codex) image generation", likely: true }] : [];
      const ep = await endpointConfig();
      if (!ep) return { data: own, endpoint: null as string | null };
      const res = await fetch(`${ep.baseUrl}/models`, { headers: ep.apiKey ? { authorization: `Bearer ${ep.apiKey}` } : {}, signal: AbortSignal.timeout(15_000) }).catch(() => null);
      const body = res?.ok ? ((await res.json().catch(() => null)) as { data?: { id?: string }[] } | null) : null;
      const ids = (body?.data ?? []).map((m) => m.id).filter((x): x is string => typeof x === "string");
      const likely = (id: string) => /image|imagen|dall|flux|diffusion|sdxl|nano|banana|seedream|gpt-image/i.test(id);
      return { data: [...own, ...ids.map((id) => ({ id, label: id, likely: likely(id) })).sort((x, y) => Number(y.likely) - Number(x.likely) || x.id.localeCompare(y.id))], endpoint: ep.baseUrl };
    }, "Editor", "see image models"),
  );

  /** Makes the narration and every sound effect that is not ready yet, so the video job only has to put them together. */
  app.post(
    "/shorts/:id/audio/generate",
    guarded(
      async ({ params, body }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        const v = parse(z.object({ force: z.boolean().optional() }), body ?? {});
        const p = await audioOf(s.id);
        if (!p.voiceId) throw invalid("Pick a voice first.");
        await ensureVoiceover({ workspaceId: a.workspaceId, shortId: s.id, force: v.force });
        for (const cue of p.sfx.filter((c) => c.status !== "ready" || v.force)) await makeSfx(s.id, a.workspaceId, a.user.id, cue.id, false);
        return audioOf(s.id);
      },
      "Editor",
      "generate the audio",
    ),
  );

  /* ---------- produce ---------- */
  const produceOf = async (shortId: string) => {
    await q("insert into produce_plans (short_id) values ($1) on conflict do nothing", [shortId]);
    const r = await one<{ engine: VideoEngine; image_model: string }>("select engine, image_model from produce_plans where short_id = $1", [shortId], "Plan");
    return { shortId, engine: r.engine, imageModel: r.image_model };
  };

  app.get("/shorts/:id/produce", guarded(async ({ params }, a) => {
    await ownShort(params.id, a.workspaceId);
    return produceOf(params.id);
  }));

  app.put(
    "/shorts/:id/produce",
    guarded(
      async ({ params, body }, a) => {
        await ownShort(params.id, a.workspaceId);
        const v = parse(z.object({ engine: z.enum(VIDEO_ENGINES.map((e) => e.id) as [string, ...string[]], { message: "Pick one of the listed video engines." }), imageModel: z.string().trim().max(120).optional() }), body);
        await produceOf(params.id);
        await q("update produce_plans set engine = $2, image_model = coalesce($3, image_model) where short_id = $1", [params.id, v.engine, v.imageModel ?? null]);
        return produceOf(params.id);
      },
      "Editor",
      "choose the video engine",
    ),
  );
}

