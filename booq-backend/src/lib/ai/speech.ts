import type { AudioLanguage, Voice } from "@booq/api-types";
import { AUDIO_LANGUAGES } from "@booq/api-types";
import { env } from "../env.ts";
import { AppError, invalid } from "../errors.ts";
import { assertBudget, recordCall } from "./budget.ts";
import { notConfigured } from "./claude.ts";

const EL = "https://api.elevenlabs.io/v1";
const FREE_PREFIX = "free-";

export type Alignment = { chars: string[]; start: number[]; end: number[] };
export type Speech = { bytes: Uint8Array; ext: "mp3" | "wav"; alignment?: Alignment; durationSec?: number };

/** Voice ids: `el:<elevenlabs voice id>` for ElevenLabs, `free-id` or `free-en` for the free engine. */
const elId = (voiceId: string) => (voiceId.startsWith("el:") ? voiceId.slice(3) : null);

const freeConfigured = () => Boolean(env().freeTtsUrl);

let voiceCache: { at: number; voices: Voice[] } | undefined;

export async function listVoices(): Promise<Voice[]> {
  const out: Voice[] = [];
  const { elevenLabsKey } = env();
  if (elevenLabsKey) {
    if (!voiceCache || Date.now() - voiceCache.at > 600_000) {
      try {
        const res = await fetch(`${EL}/voices`, { headers: { "xi-api-key": elevenLabsKey }, signal: AbortSignal.timeout(20_000) });
        if (res.ok) {
          const body = (await res.json()) as { voices: { voice_id: string; name: string; labels?: Record<string, string>; description?: string }[] };
          voiceCache = {
            at: Date.now(),
            voices: body.voices.map((v) => ({
              id: `el:${v.voice_id}`,
              name: v.name,
              provider: "elevenlabs" as const,
              style: v.labels?.descriptive ?? v.labels?.accent ?? v.description ?? "ElevenLabs",
              languages: [...AUDIO_LANGUAGES],
            })),
          };
        }
      } catch {
        /* the list stays empty; the Audio step shows "no voice for this language" */
      }
    }
    out.push(...(voiceCache?.voices ?? []));
  }
  if (freeConfigured()) {
    out.push(
      { id: "free-id", name: "Free voice, Indonesian", provider: "free", style: "Open-source TTS", languages: ["Indonesian"] },
      { id: "free-en", name: "Free voice, English", provider: "free", style: "Open-source TTS", languages: ["English"] },
    );
  }
  return out;
}

export function checkVoice(provider: "elevenlabs" | "free", language: AudioLanguage) {
  if (provider === "elevenlabs" && !env().elevenLabsKey) throw notConfigured("ElevenLabs", "Set ELEVENLABS_API_KEY in the backend .env.");
  if (provider === "free" && !freeConfigured()) throw notConfigured("Free voice", "Set FREE_TTS_URL to an OpenAI-compatible open-source TTS server.");
  if (provider === "free" && language !== "Indonesian" && language !== "English")
    throw invalid("The free voice supports Indonesian and English only. Use ElevenLabs for other languages.");
}

type SpeakCtx = { workspaceId: string; jobId?: string | null; purpose: string };

export async function speak(ctx: SpeakCtx, voiceId: string, language: AudioLanguage, text: string): Promise<Speech> {
  const el = elId(voiceId);
  if (el) return elevenSpeak(ctx, el, text);
  if (voiceId.startsWith(FREE_PREFIX)) return freeSpeak(ctx, voiceId, language, text);
  throw invalid("Unknown voice. Pick one again in the Audio step.");
}

async function elevenSpeak(ctx: SpeakCtx, voice: string, text: string): Promise<Speech> {
  const { elevenLabsKey } = env();
  if (!elevenLabsKey) throw notConfigured("ElevenLabs", "Set ELEVENLABS_API_KEY in the backend .env.");
  await assertBudget(ctx.workspaceId);
  const model = "eleven_multilingual_v2";
  const res = await fetch(`${EL}/text-to-speech/${encodeURIComponent(voice)}/with-timestamps`, {
    method: "POST",
    headers: { "xi-api-key": elevenLabsKey, "content-type": "application/json" },
    body: JSON.stringify({ text, model_id: model }),
    signal: AbortSignal.timeout(120_000),
  }).catch(() => {
    throw new AppError(502, "provider.unreachable", "Could not reach ElevenLabs.");
  });
  if (!res.ok) throw new AppError(502, "provider.failed", `ElevenLabs rejected the request (${res.status}).`);
  const body = (await res.json()) as {
    audio_base64: string;
    alignment?: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] };
  };
  await recordCall(ctx.workspaceId, ctx.purpose, { provider: "elevenlabs", model, chars: text.length }, ctx.jobId);
  const a = body.alignment;
  return {
    bytes: Buffer.from(body.audio_base64, "base64"),
    ext: "mp3",
    alignment: a && { chars: a.characters, start: a.character_start_times_seconds, end: a.character_end_times_seconds },
    durationSec: a?.character_end_times_seconds.at(-1),
  };
}

/** Any OpenAI-compatible `/audio/speech` server works (self-hosted open-source TTS). */
async function freeSpeak(ctx: SpeakCtx, voiceId: string, language: AudioLanguage, text: string): Promise<Speech> {
  const { freeTtsUrl, freeTtsKey, freeTtsVoiceId, freeTtsVoiceEn } = env();
  if (!freeTtsUrl) throw notConfigured("Free voice", "Set FREE_TTS_URL.");
  const voice = voiceId === "free-id" || language === "Indonesian" ? freeTtsVoiceId : freeTtsVoiceEn;
  const res = await fetch(`${freeTtsUrl.replace(/\/$/, "")}/audio/speech`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(freeTtsKey ? { authorization: `Bearer ${freeTtsKey}` } : {}) },
    body: JSON.stringify({ model: "tts-1", input: text, voice, response_format: "mp3" }),
    signal: AbortSignal.timeout(180_000),
  }).catch(() => {
    throw new AppError(502, "provider.unreachable", "The free TTS server could not be reached.");
  });
  if (!res.ok) throw new AppError(502, "provider.failed", `The free TTS server rejected the request (${res.status}).`);
  await recordCall(ctx.workspaceId, ctx.purpose, { provider: "free-tts", model: "open-source", chars: text.length }, ctx.jobId);
  return { bytes: new Uint8Array(await res.arrayBuffer()), ext: "mp3" };
}

/** ElevenLabs sound effect from a text prompt. */
export async function soundEffect(ctx: SpeakCtx, prompt: string, durationSec?: number): Promise<Speech> {
  const { elevenLabsKey } = env();
  if (!elevenLabsKey) throw notConfigured("ElevenLabs", "Set ELEVENLABS_API_KEY in the backend .env.");
  await assertBudget(ctx.workspaceId);
  const res = await fetch(`${EL}/sound-generation`, {
    method: "POST",
    headers: { "xi-api-key": elevenLabsKey, "content-type": "application/json" },
    body: JSON.stringify({ text: prompt, ...(durationSec ? { duration_seconds: durationSec } : {}) }),
    signal: AbortSignal.timeout(90_000),
  }).catch(() => {
    throw new AppError(502, "provider.unreachable", "Could not reach ElevenLabs.");
  });
  if (!res.ok) throw new AppError(502, "provider.failed", `ElevenLabs rejected the sound effect (${res.status}).`);
  await recordCall(ctx.workspaceId, ctx.purpose, { provider: "elevenlabs-sfx", model: "sound-generation", calls: 1 }, ctx.jobId);
  return { bytes: new Uint8Array(await res.arrayBuffer()), ext: "mp3", durationSec };
}
