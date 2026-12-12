import type { AnyElysia } from "elysia";
import { z } from "zod";
import type { AudioLanguage, AudioPlan, Camera, ReviewStatus, ScriptBeat, SfxCue, Storyboard, StoryboardPanel, VideoEngine } from "@booq/api-types";
import { AUDIO_LANGUAGES, CAMERAS, VIDEO_ENGINES, VOICE_PROVIDERS } from "@booq/api-types";
import { AppError, conflict, invalid, notFound } from "../lib/errors.ts";
import { iso, newId, noContent, parse } from "../lib/http.ts";
import { claudeReady } from "../lib/ai/claude.ts";
import { listVoices, soundEffect } from "../lib/ai/speech.ts";
import { WORDS_PER_SEC, planStoryboard, replanPanel } from "../lib/ai/tasks.ts";
import { saveFile, sizeLabel } from "../lib/storage.ts";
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
});

async function referenceTexts(shortId: string) {
  const rows = await q<{ title: string; note: string; url: string | null }>("select title, note, url from short_references where short_id = $1 order by created_at", [shortId]);
  return rows.map((r) => [r.title, r.note, r.url].filter(Boolean).join(" - "));
}

/* ---------- audio ---------- */

type AudioData = Omit<AudioPlan, "shortId" | "updatedAt">;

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
  return { shortId, ...r.data, updatedAt: iso(r.updated_at) };
}

async function saveAudio(p: AudioPlan): Promise<AudioPlan> {
  const { shortId, updatedAt: _u, ...data } = p;
  await q("update audio_plans set data = $2::jsonb, updated_at = now() where short_id = $1", [shortId, json(data)]);
  return audioOf(shortId);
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
      async ({ params }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        const b = await boardOf(s.id);
        editable(b);
        const script = await latestScript(s.id);
        if (!script?.beats.length) throw new AppError(422, "storyboard.no_script", "Write a script first. A storyboard is planned from its beats.");
        const refs = await referenceTexts(s.id);
        const panels = claudeReady()
          ? await planStoryboard({ workspaceId: a.workspaceId }, { beats: script.beats, lengthSec: s.length_sec, references: refs })
          : plainPanels(script.beats);
        return saveBoard({ ...b, panels, version: b.version + 1, status: "draft" });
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
      async ({ params }, a) => {
        const s = await ownShort(params.id, a.workspaceId);
        const b = await boardOf(s.id);
        editable(b);
        const p = b.panels.find((x) => x.id === params.panelId);
        if (!p) throw notFound("Panel");
        if (p.locked) throw conflict("panel.locked", "Unlock this panel before regenerating it.");
        const next = claudeReady()
          ? await replanPanel({ workspaceId: a.workspaceId }, p, { lengthSec: s.length_sec, references: await referenceTexts(s.id) })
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
        const p = await audioOf(s.id);
        const cue = p.sfx.find((x) => x.id === params.cueId);
        if (!cue) throw notFound("Sound effect");
        const put = (patch: Partial<SfxCue>) => saveAudio({ ...p, sfx: p.sfx.map((x) => (x.id === cue.id ? { ...x, ...patch } : x)) });
        try {
          const out = await soundEffect({ workspaceId: a.workspaceId, purpose: "sfx" }, cue.prompt);
          const file = await saveFile(out.bytes, out.ext);
          const assetId = newId();
          await q(
            "insert into assets (id, workspace_id, name, kind, size_label, meta, duration, folder, storage_key, mime, size_bytes, created_by) values ($1,$2,$3,'Audio',$4,'Sound effect, ElevenLabs',null,'Sound effects',$5,'audio/mpeg',$6,$7)",
            [assetId, a.workspaceId, `${cue.label}.${out.ext}`, sizeLabel(file.size), file.key, file.size, a.user.id],
          );
          await q("insert into asset_usages (asset_id, short_id, role) values ($1,$2,'sfx') on conflict do nothing", [assetId, s.id]);
          return await put({ status: "ready", assetId, error: null });
        } catch (e) {
          // Keep the failure on the cue so the user sees why, then let the caller see the same error.
          await put({ status: "failed", error: (e as Error).message });
          throw e;
        }
      },
      "Editor",
      "generate sound effects",
    ),
  );

  /* ---------- produce ---------- */
  const produceOf = async (shortId: string) => {
    await q("insert into produce_plans (short_id) values ($1) on conflict do nothing", [shortId]);
    const r = await one<{ engine: VideoEngine }>("select engine from produce_plans where short_id = $1", [shortId], "Plan");
    return { shortId, engine: r.engine };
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
        const v = parse(z.object({ engine: z.enum(VIDEO_ENGINES.map((e) => e.id) as [string, ...string[]], { message: "Pick one of the listed video engines." }) }), body);
        await produceOf(params.id);
        await q("update produce_plans set engine = $2 where short_id = $1", [params.id, v.engine]);
        return produceOf(params.id);
      },
      "Editor",
      "choose the video engine",
    ),
  );
}

