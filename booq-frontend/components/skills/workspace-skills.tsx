"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useUpdateWorkspace, useWorkspace } from "@/lib/api/resources";
import { useSkillActions, useSkillSearch, useSkills } from "@/lib/api/skills";
import type { Workspace } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { ErrorState } from "@/components/empty/error-state";
import { Icon } from "@/components/icon/icon";
import { SearchInput } from "@/components/input/search-input";
import { Skeleton } from "@/components/loading/skeleton";

/**
 * The skills every AI task in this workspace loads before it answers (scripts, storyboards,
 * captions, the Agent). Skills only apply to models run through Hermes.
 */
export function WorkspaceSkills({ w: draft }: { w: Workspace }) {
  const w = useWorkspace(draft.id).data ?? draft;
  const skills = useSkills();
  const update = useUpdateWorkspace();
  const { install, remove, addCustom } = useSkillActions();
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const hits = useSkillSearch(submitted);
  const [mdName, setMdName] = useState("");
  const [mdText, setMdText] = useState("");
  const pickMd = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setMdText(text);
    const fromFile = file.name
      .replace(/\.(md|markdown|txt)$/i, "")
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    setMdName(
      (n) =>
        n ||
        (text
          .match(/^name:\s*(.+)$/m)?.[1]
          ?.trim()
          .replace(/^["']|["']$/g, "") ??
          fromFile),
    );
  };

  const chosen = new Set(w.skills);
  const toggle = (name: string) => {
    const next = chosen.has(name) ? w.skills.filter((s) => s !== name) : [...w.skills, name];
    update.mutate({ id: w.id, skills: next }, { onError: (e) => toast.error(e.message) });
  };
  const all = skills.data?.data ?? [];
  const shown = all.filter((s) =>
    `${s.name} ${s.description} ${s.category}`.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const have = new Set(all.map((s) => s.name));

  return (
    <Card>
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-[15px] font-bold">Skills</h2>
        <span className="text-xs text-t3">{w.skills.length} on in this workspace</span>
      </div>
      <p className="text-[13px] text-t2">
        Skills are written instructions Hermes reads before it answers, such as a house style or a
        checklist. The ones you turn on here apply to every script, storyboard, caption and Agent
        reply in this workspace that runs on a Hermes model.
      </p>
      {skills.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : skills.isError ? (
        <ErrorState
          message={skills.error.message}
          onRetry={() => void skills.refetch()}
        />
      ) : (
        <>
          <SearchInput
            label="Filter installed skills"
            placeholder="Filter installed skills"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <ul className="flex max-h-72 flex-col overflow-y-auto rounded-xl bg-s2">
            {shown.length === 0 && (
              <li className="px-3.5 py-3 text-[13px] text-t3">
                No installed skill matches "{filter}".
              </li>
            )}
            {shown.map((s) => (
              <li
                key={s.name}
                className="flex items-start gap-3 border-b border-white/5 px-3.5 py-2.5 last:border-b-0"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 size-4"
                    checked={chosen.has(s.name)}
                    disabled={update.isPending}
                    onChange={() => toggle(s.name)}
                  />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold">
                      {s.name} <span className="font-normal text-t3">· {s.category}</span>
                    </span>
                    {s.description && (
                      <span className="block text-xs text-t2">{s.description}</span>
                    )}
                  </span>
                </label>
                {s.removable && (
                  <button
                    type="button"
                    aria-label={`Remove ${s.name}`}
                    title="Remove this skill from Hermes"
                    disabled={remove.isPending}
                    onClick={() =>
                      remove.mutate(s.name, {
                        onSuccess: () => {
                          if (chosen.has(s.name)) toggle(s.name);
                          toast.success(`${s.name} removed.`);
                        },
                        onError: (e) => toast.error(e.message),
                      })
                    }
                    className="grid size-7 shrink-0 place-items-center rounded-full text-t3 outline-none hover:bg-s3 hover:text-red focus-visible:ring-2 focus-visible:ring-blue2"
                  >
                    <Icon
                      name="trash"
                      size={15}
                    />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <form
        className="flex flex-col gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          addCustom.mutate(
            { name: mdName.trim(), content: mdText },
            {
              onSuccess: () => {
                toast.success(`${mdName.trim()} added. Turn it on in the list above.`);
                setMdName("");
                setMdText("");
              },
              onError: (e) => toast.error(e.message),
            },
          );
        }}
      >
        <div className="text-[13px] font-semibold">Add your own skill (.md)</div>
        <p className="text-xs text-t3">
          Upload a SKILL.md or paste the text: your rules for hooks, characters, colours, pacing,
          anything Hermes should always follow in this studio.
        </p>
        <div className="flex gap-2">
          <input
            aria-label="Skill name"
            value={mdName}
            onChange={(e) => setMdName(e.target.value)}
            placeholder="skill-name"
            className="h-10 min-w-0 flex-1 rounded-xl bg-s2 px-3.5 text-sm outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2"
          />
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-s2 px-4 text-[13px] font-semibold hover:bg-s3 focus-within:ring-2 focus-within:ring-blue2">
            <Icon
              name="upload"
              size={15}
            />
            Upload .md
            <input
              type="file"
              accept=".md,.markdown,.txt,text/markdown,text/plain"
              className="sr-only"
              onChange={(e) => {
                void pickMd(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        <textarea
          aria-label="Skill text"
          rows={5}
          value={mdText}
          onChange={(e) => setMdText(e.target.value)}
          placeholder={
            "# Our character\nThe host is a cartoon fox with a red scarf. Always show the scarf..."
          }
          className="w-full resize-y rounded-xl bg-s2 px-3.5 py-3 text-sm leading-relaxed outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2"
        />
        <div>
          <Button
            type="submit"
            size="sm"
            icon="plus"
            disabled={addCustom.isPending || !mdName.trim() || mdText.trim().length < 20}
          >
            {addCustom.isPending ? "Adding…" : "Add skill"}
          </Button>
        </div>
      </form>

      <form
        className="flex flex-col gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(query.trim());
        }}
      >
        <div className="text-[13px] font-semibold">Add a skill</div>
        <div className="flex gap-2">
          <SearchInput
            label="Search skill registries"
            placeholder="Search registries, for example copywriting"
            className="flex-1"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button
            type="submit"
            size="sm"
            className="h-10"
            disabled={query.trim().length < 2}
          >
            Search
          </Button>
        </div>
        {submitted && hits.isPending && <span className="text-xs text-t3">Searching…</span>}
        {hits.isError && <span className="text-xs text-red">{hits.error.message}</span>}
        {hits.data && hits.data.data.length === 0 && (
          <span className="text-xs text-t3">No skill found for "{submitted}".</span>
        )}
        {hits.data && hits.data.data.length > 0 && (
          <ul className="flex max-h-60 flex-col overflow-y-auto rounded-xl bg-s2">
            {hits.data.data.map((h) => (
              <li
                key={h.identifier}
                className="flex items-center gap-3 border-b border-white/5 px-3.5 py-2.5 last:border-b-0"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-semibold">{h.name}</span>
                  <span className="block truncate text-xs text-t3">
                    {h.identifier} · {h.source}
                    {h.trust ? ` · ${h.trust}` : ""}
                  </span>
                </span>
                {have.has(h.name) ? (
                  <span className="text-xs text-t3">Installed</span>
                ) : (
                  <Button
                    size="sm"
                    icon="plus"
                    disabled={install.isPending}
                    onClick={() =>
                      install.mutate(h.identifier, {
                        onSuccess: () =>
                          toast.success(`${h.name} added. Turn it on in the list above.`),
                        onError: (e) => toast.error(e.message),
                      })
                    }
                  >
                    {install.isPending && install.variables === h.identifier ? "Adding…" : "Add"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        <span className="text-xs text-t3">
          Skills come from public registries and run as instructions, so add only ones you trust.
          Adding and removing needs an admin.
        </span>
      </form>
    </Card>
  );
}
