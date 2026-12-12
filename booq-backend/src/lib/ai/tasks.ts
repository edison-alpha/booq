import { z } from "zod";
import type { AudioLanguage, InboxTag, Platform, ScriptBeat, StoryboardPanel } from "@booq/api-types";
import { CAMERAS, INBOX_TAGS } from "@booq/api-types";
import { clock, newId } from "../http.ts";
import { claude, claudeJson } from "./claude.ts";

/** Spoken words per second used to turn text length into time. PRD 8B uses 2.5 for Indonesian. */
export const WORDS_PER_SEC = 2.5;

type Ctx = { workspaceId: string; purpose: string; jobId?: string | null };
const ctxOf = (c: { workspaceId: string; jobId?: string | null }, purpose: string): Ctx => ({ ...c, purpose });

export const wordCount = (t: string) => t.split(/\s+/).filter(Boolean).length;

/** Beats as the editor stores them: kind and text, with start times worked out from the words before each beat. */
export function timed(beats: { kind: ScriptBeat["kind"]; text: string }[]): ScriptBeat[] {
  let words = 0;
  return beats.map((b) => {
    const at = clock(words / WORDS_PER_SEC);
    words += wordCount(b.text);
    return { kind: b.kind, at, text: b.text };
  });
}

const BeatsOut = z.object({
  beats: z
    .array(z.object({ kind: z.enum(["Hook", "Beat", "CTA"]), text: z.string().min(1) }))
    .min(2),
});

export type ScriptBrief = {
  topic: string;
  series?: string | null;
  lengthSec: number;
  tone?: string;
  brandVoice?: string;
  language?: string;
  platforms?: Platform[];
  notes?: string;
  references?: string[];
};

export async function writeScript(c: { workspaceId: string; jobId?: string | null }, b: ScriptBrief) {
  const words = Math.round(b.lengthSec * WORDS_PER_SEC);
  const out = await claudeJson(ctxOf(c, "script.generate"), {
    system:
      "You write scripts for short vertical videos that one person reads aloud. Plain spoken sentences, no stage directions, no hashtags, no emoji.",
    prompt: [
      `Topic: ${b.topic}`,
      b.series ? `Series: ${b.series}` : "",
      `Language: ${b.language ?? "Indonesian"}`,
      `Tone: ${b.tone ?? "Calm expert, a little funny"}`,
      b.brandVoice ? `Brand voice: ${b.brandVoice}` : "",
      b.platforms?.length ? `Platforms: ${b.platforms.join(", ")}` : "",
      b.notes ? `Notes from the team: ${b.notes}` : "",
      b.references?.length ? `References to follow:\n- ${b.references.join("\n- ")}` : "",
      `Total length: about ${words} spoken words (${b.lengthSec} seconds).`,
      'Return {"beats":[{"kind":"Hook"|"Beat"|"CTA","text":"..."}]}. First beat is the Hook, last is the CTA, 3 to 6 beats in total.',
    ]
      .filter(Boolean)
      .join("\n"),
    schema: BeatsOut,
  });
  return timed(out.beats);
}

export async function rewriteBeat(
  c: { workspaceId: string; jobId?: string | null },
  beats: ScriptBeat[],
  index: number,
  instruction: string,
) {
  const out = await claudeJson(ctxOf(c, "script.rewrite"), {
    system: "You edit one beat of a short video script. Keep the voice and the length close to the original.",
    prompt: `Script:\n${beats.map((b, i) => `${i + 1}. [${b.kind}] ${b.text}`).join("\n")}\n\nRewrite beat ${index + 1}. Instruction: ${instruction}\nReturn {"text":"..."}`,
    schema: z.object({ text: z.string().min(1) }),
  });
  return beats.map((b, i) => (i === index ? { ...b, text: out.text } : b));
}

export async function translateBeats(
  c: { workspaceId: string; jobId?: string | null },
  beats: ScriptBeat[],
  language: AudioLanguage,
) {
  const out = await claudeJson(ctxOf(c, "script.translate"), {
    system: "You translate short video scripts for dubbing. Keep every beat, keep it speakable, keep the length close.",
    prompt: `Translate into ${language}.\n${JSON.stringify(beats.map((b) => ({ kind: b.kind, text: b.text })))}\nReturn {"beats":[{"kind":"Hook"|"Beat"|"CTA","text":"..."}]} with the same number of beats.`,
    schema: BeatsOut,
  });
  return timed(out.beats);
}

const PanelsOut = z.object({
  panels: z
    .array(
      z.object({
        beat: z.number().int().min(1),
        visual: z.string().min(1),
        camera: z.enum(CAMERAS),
        durationSec: z.number().min(0.8).max(12),
        overlayText: z.string().default(""),
      }),
    )
    .min(1),
});

export type Plan = { beats: ScriptBeat[]; lengthSec: number; styleNotes?: string; references?: string[] };

export async function planStoryboard(
  c: { workspaceId: string; jobId?: string | null },
  p: Plan,
): Promise<StoryboardPanel[]> {
  const out = await claudeJson(ctxOf(c, "storyboard.plan"), {
    system:
      "You plan the shots of a short vertical 9:16 video from its script. Each panel is one shot: what the viewer sees, the camera, and how long it stays.",
    prompt: [
      `Target length: ${p.lengthSec} seconds. The panel durations should add up close to it.`,
      p.styleNotes ? `Style: ${p.styleNotes}` : "",
      p.references?.length ? `References to follow:\n- ${p.references.join("\n- ")}` : "",
      `Script beats:\n${p.beats.map((b, i) => `${i + 1}. [${b.kind}] ${b.text}`).join("\n")}`,
      `Cameras allowed: ${CAMERAS.join(", ")}.`,
      'Return {"panels":[{"beat":<beat number>,"visual":"...","camera":"...","durationSec":<number>,"overlayText":"" }]}. One or two panels per beat, in order.',
    ]
      .filter(Boolean)
      .join("\n"),
    schema: PanelsOut,
    maxTokens: 3000,
  });
  return out.panels.map((x) => {
    const beat = p.beats[Math.min(x.beat, p.beats.length) - 1]!;
    return {
      id: newId(),
      beat: beat.kind,
      narration: beat.text,
      visual: x.visual,
      camera: x.camera,
      durationMs: Math.round(x.durationSec * 1000),
      overlayText: x.overlayText,
      locked: false,
    };
  });
}

export async function replanPanel(
  c: { workspaceId: string; jobId?: string | null },
  panel: StoryboardPanel,
  context: { lengthSec: number; references?: string[] },
): Promise<Pick<StoryboardPanel, "visual" | "camera" | "durationMs" | "overlayText">> {
  const out = await claudeJson(ctxOf(c, "storyboard.panel"), {
    system: "You rework one shot of a short vertical video storyboard. Give a different take on the same narration.",
    prompt: [
      `Narration: ${panel.narration || "(silent)"}`,
      `Current visual: ${panel.visual || "(empty)"}, camera ${panel.camera}.`,
      context.references?.length ? `References:\n- ${context.references.join("\n- ")}` : "",
      `Cameras allowed: ${CAMERAS.join(", ")}.`,
      'Return {"visual":"...","camera":"...","durationSec":<number>,"overlayText":""}',
    ]
      .filter(Boolean)
      .join("\n"),
    schema: PanelsOut.shape.panels.element.omit({ beat: true }),
  });
  return { visual: out.visual, camera: out.camera, durationMs: Math.round(out.durationSec * 1000), overlayText: out.overlayText };
}

export async function writeCaption(
  c: { workspaceId: string; jobId?: string | null },
  i: { title: string; platform: Platform; series?: string | null; brandVoice?: string; language?: string },
): Promise<string> {
  const r = await claude(ctxOf(c, "caption"), {
    system:
      "You write social captions for short videos. Return only the caption text. Match the platform: X is one short line with at most one hashtag, YouTube is a title line plus a short description, the others are a hook line, one or two lines, then up to three hashtags. No emoji.",
    messages: [
      {
        role: "user",
        content: `Platform: ${i.platform}\nTitle: ${i.title}\n${i.series ? `Series: ${i.series}\n` : ""}Language: ${i.language ?? "Indonesian"}\n${i.brandVoice ? `Brand voice: ${i.brandVoice}` : ""}`,
      },
    ],
    maxTokens: 400,
  });
  return r.text.trim();
}

const InboxOut = z.object({ tag: z.enum(INBOX_TAGS), suggestedReply: z.string() });

/** Sorts an incoming comment or DM and drafts an answer. Anything unclear stays "Needs a human". */
export async function triage(
  c: { workspaceId: string },
  m: { text: string; platform: Platform; brandVoice?: string },
): Promise<{ tag: InboxTag; suggestedReply: string }> {
  return claudeJson(ctxOf(c, "inbox.triage"), {
    system: `You triage comments and DMs for a creator. Tags: ${INBOX_TAGS.join(", ")}. Use "Needs a human" for brand deals, complaints, medical or legal questions and anything you are unsure about. Draft a short friendly reply in the same language as the message.`,
    prompt: `Platform: ${m.platform}\n${m.brandVoice ? `Brand voice: ${m.brandVoice}\n` : ""}Message: ${m.text}\nReturn {"tag":"...","suggestedReply":"..."}`,
    schema: InboxOut,
    maxTokens: 500,
  });
}
