import { createHash } from "node:crypto";
import type { AudioLanguage } from "@booq/api-types";
import { AppError } from "./errors.ts";
import { newId } from "./http.ts";
import { speak } from "./ai/speech.ts";
import { saveFile, sizeLabel } from "./storage.ts";
import { q } from "../routes/kit.ts";
import { latestScript } from "../routes/shorts.ts";

export type StoredVoice = { assetId: string; hash: string };
type Stored = { voiceId: string | null; language: AudioLanguage; voiceover?: StoredVoice };

const clock = (sec?: number) => (sec ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}` : null);

/** The narration text and the voice it is read with. If either changes, a saved voice-over no longer matches. */
export async function voiceHash(shortId: string, voiceId: string | null, language: string): Promise<string> {
  const script = await latestScript(shortId);
  const text = script?.beats.map((b) => b.text).join(" ") ?? "";
  return createHash("sha256").update(`${voiceId}|${language}|${text}`).digest("hex");
}

/**
 * Returns the saved voice-over when it still matches the script and voice, and only calls the voice service when it does not.
 * That keeps a paid ElevenLabs call from running again every time a video is rendered.
 */
export async function ensureVoiceover(c: { workspaceId: string; jobId?: string | null; shortId: string; force?: boolean }): Promise<{ assetId: string | null; reused: boolean; words: number }> {
  const [row] = await q<{ data: Stored }>("select data from audio_plans where short_id = $1", [c.shortId]);
  const plan = row?.data;
  if (!plan?.voiceId) return { assetId: null, reused: false, words: 0 };
  const script = await latestScript(c.shortId);
  if (!script?.beats.length) throw new AppError(409, "script.missing", "This short has no script to read.");
  const text = script.beats.map((b) => b.text).join(" ");
  const words = text.split(/\s+/).filter(Boolean).length;
  const hash = await voiceHash(c.shortId, plan.voiceId, plan.language);
  if (!c.force && plan.voiceover?.hash === hash) {
    const [still] = await q("select 1 from assets where id = $1 and storage_key is not null", [plan.voiceover.assetId]);
    if (still) return { assetId: plan.voiceover.assetId, reused: true, words };
  }
  const out = await speak({ workspaceId: c.workspaceId, jobId: c.jobId, purpose: "voice" }, plan.voiceId, plan.language, text);
  const file = await saveFile(out.bytes, out.ext);
  const [s] = await q<{ title: string }>("select title from shorts where id = $1", [c.shortId]);
  const assetId = newId();
  await q(
    "insert into assets (id, workspace_id, name, kind, size_label, meta, duration, folder, storage_key, mime, size_bytes) values ($1,$2,$3,'Audio',$4,'Voice-over',$5,'Voice-over',$6,'audio/mpeg',$7)",
    [assetId, c.workspaceId, `${s?.title ?? "Voice-over"} voice-over.${out.ext}`, sizeLabel(file.size), clock(out.durationSec), file.key, file.size],
  );
  await q("delete from asset_usages where short_id = $1 and role = 'voice-over'", [c.shortId]);
  await q("insert into asset_usages (asset_id, short_id, role) values ($1,$2,'voice-over')", [assetId, c.shortId]);
  await q("update audio_plans set data = jsonb_set(data, '{voiceover}', $2::jsonb), updated_at = now() where short_id = $1", [c.shortId, JSON.stringify({ assetId, hash } satisfies StoredVoice)]);
  return { assetId, reused: false, words };
}
