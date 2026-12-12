"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useScriptActions, type ScriptVersion } from "@/lib/api/script";
import { AiModelSelect, useAiChoice } from "@/components/ai/ai-model-select";
import type { ScriptBeat } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { Chip } from "@/components/badge/chip";
import { Select } from "@/components/select/select";
import { TextArea } from "@/components/input/text-input";
import { TONES } from "@/modules/Script/utils/constant";
import { SHORT_LENGTHS, type ShortLength } from "@/lib/api/types";
import { lengthLabel, wordsOf } from "@/modules/Script/utils/helpers";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/** The script as real versions: write with AI, edit a beat by hand, ask for one beat to change, restore an older version. */
export function Draft({
  shortId,
  title,
  lengthSec,
  versions,
  view,
}: {
  shortId: string;
  title: string;
  lengthSec: ShortLength;
  versions: ScriptVersion[];
  view: "Draft" | "Versions";
}) {
  const latest = versions[0];
  const { save, generate, rewrite } = useScriptActions(shortId);
  const [topic, setTopic] = useState(title);
  const [tone, setTone] = useState<string>(TONES[0]);
  const { ai } = useAiChoice();
  const [length, setLength] = useState<string>(String(lengthSec));
  const [notes, setNotes] = useState("");
  const [edits, setEdits] = useState<Record<number, string>>({});
  const [ask, setAsk] = useState<Record<number, string>>({});
  const busy = save.isPending || generate.isPending || rewrite.isPending;
  const beats: ScriptBeat[] = (latest?.beats ?? []).map((b, i) => ({
    ...b,
    text: edits[i] ?? b.text,
  }));
  const dirty = Object.keys(edits).length > 0;
  const words = wordsOf(beats);
  const fail = (e: Error) => toast.error(e.message);

  if (view === "Versions")
    return (
      <Card className="gap-3">
        <h2 className="text-[15px] font-bold">Versions</h2>
        {versions.length === 0 && <span className="text-[13px] text-t3">No script yet.</span>}
        {versions.map((v, i) => (
          <div
            key={v.version}
            className="flex flex-col gap-2 rounded-xl bg-s2 p-3.5"
          >
            <div className="flex items-center gap-2 text-[13px]">
              <b>v{v.version}</b>
              <span className="text-t3">
                {v.author} · {when(v.at)}
              </span>
              <span className="flex-1" />
              {i === 0 ? (
                <Chip>Current</Chip>
              ) : (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    save.mutate(v.beats, {
                      onSuccess: () => toast.success(`Restored v${v.version} as a new version.`),
                      onError: fail,
                    })
                  }
                >
                  Restore
                </Button>
              )}
            </div>
            <p className="line-clamp-3 text-[13px] text-t2">
              {v.beats.map((b) => b.text).join(" ")}
            </p>
          </div>
        ))}
      </Card>
    );

  return (
    <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
      <Card className="h-fit gap-3.5">
        <h2 className="text-[15px] font-bold">Write with AI</h2>
        <label className="flex flex-col gap-1.5 text-xs font-medium text-t3">
          Topic
          <TextArea
            rows={2}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
        </label>
        <div className="flex flex-col gap-1.5 text-xs font-medium text-t3">
          Tone
          <Select
            label="Tone"
            variant="field"
            value={tone}
            onChange={setTone}
            options={[...TONES]}
          />
        </div>
        <div className="flex flex-col gap-1.5 text-xs font-medium text-t3">
          Model
          <AiModelSelect />
        </div>
        <div className="flex flex-col gap-1.5 text-xs font-medium text-t3">
          Video length
          <Select
            label="Video length"
            variant="field"
            value={length}
            onChange={setLength}
            options={SHORT_LENGTHS.map((l) => ({ value: String(l), label: lengthLabel(l) }))}
          />
          <span className="font-normal">
            About {Math.round(Number(length) * 2.5)} spoken words.
          </span>
        </div>
        <label className="flex flex-col gap-1.5 text-xs font-medium text-t3">
          Notes (optional)
          <TextArea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Facts to include, things to avoid"
          />
        </label>
        <Button
          variant="primary"
          icon="wand"
          disabled={busy || !topic.trim()}
          onClick={() =>
            generate.mutate(
              {
                topic: topic.trim(),
                tone,
                lengthSec: Number(length) as ShortLength,
                notes: notes.trim() || undefined,
                ai,
              },
              {
                onSuccess: (v) => {
                  setEdits({});
                  toast.success(`Script v${v.version} written.`);
                },
                onError: fail,
              },
            )
          }
        >
          {generate.isPending ? "Writing..." : latest ? "Write a new version" : "Write the script"}
        </Button>
        <span className="text-xs text-t3">
          Uses your saved references and brand voice. Every change is kept as a version.
        </span>
      </Card>

      <Card className="gap-3.5">
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-t2">
          <b className="text-[15px] text-t1">Script</b>
          {latest && (
            <span>
              v{latest.version} · {words} words · about {Math.round(words / 3.4)} seconds read aloud
            </span>
          )}
          <span className="flex-1" />
          <Button
            variant="primary"
            icon="check"
            disabled={!dirty || busy}
            onClick={() =>
              save.mutate(beats, {
                onSuccess: (v) => {
                  setEdits({});
                  toast.success(`Saved as v${v.version}.`);
                },
                onError: fail,
              })
            }
          >
            Save changes
          </Button>
        </div>
        {!latest && (
          <span className="rounded-xl bg-s2 p-4 text-[13px] text-t2">
            No script yet. Write the brief on the left and the AI drafts the beats.
          </span>
        )}
        {beats.map((b, i) => (
          <div
            key={i}
            className="flex flex-col gap-2 rounded-xl bg-s2 p-3.5"
          >
            <div className="flex items-center gap-2 text-xs text-t3">
              <b className="text-t2">{b.kind}</b>
              <span>{b.at}</span>
            </div>
            <TextArea
              rows={3}
              value={b.text}
              onChange={(e) => setEdits((x) => ({ ...x, [i]: e.target.value }))}
            />
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const instruction = ask[i]?.trim();
                if (!instruction) return;
                if (dirty)
                  return toast.error("Save your edits first, then ask the AI to change a beat.");
                rewrite.mutate(
                  { index: i, instruction, ai },
                  {
                    onSuccess: () => {
                      setAsk((a) => ({ ...a, [i]: "" }));
                      toast.success("Beat rewritten.");
                    },
                    onError: fail,
                  },
                );
              }}
            >
              <input
                aria-label={`Ask the AI to change beat ${i + 1}`}
                value={ask[i] ?? ""}
                onChange={(e) => setAsk((a) => ({ ...a, [i]: e.target.value }))}
                placeholder="Ask the AI to change this beat, for example make it shorter"
                className="h-9 min-w-0 flex-1 rounded-lg bg-s3 px-3 text-[13px] outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2"
              />
              <Button
                size="sm"
                type="submit"
                disabled={busy || !(ask[i] ?? "").trim()}
              >
                {rewrite.isPending && rewrite.variables?.index === i ? "Working..." : "Rewrite"}
              </Button>
            </form>
          </div>
        ))}
      </Card>
    </div>
  );
}
