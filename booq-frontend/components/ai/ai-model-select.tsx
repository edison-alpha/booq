"use client";

import { useAgentModels } from "@/lib/api/hooks";
import { useDocs } from "@/lib/api/docs";
import Link from "next/link";
import { useWorkspace } from "@/lib/api/resources";
import { useUi } from "@/lib/stores/ui-store";
import { Select } from "@/components/select/select";

const keyOf = (m: { provider: string; id: string }) => `${m.provider}:${m.id}`;

/** Tells which skills and style the server loads for this workspace, since they are applied there and not visible in the request. */
function SkillsInUse() {
  const id = useUi((s) => s.workspaceId);
  return id ? <SkillsLine id={id} /> : null;
}

function SkillsLine({ id }: { id: string }) {
  const w = useWorkspace(id);
  const docs = useDocs();
  if (!w.data) return null;
  const names = { prd: "PRD", brand_assets: "brand assets", brand_kit: "brand kit" } as const;
  const kinds = [...new Set((docs.data?.data ?? []).map((d) => names[d.kind]))];
  const skills = w.data.skills;
  return (
    <span className="text-[11px] font-normal leading-snug text-t3">
      {skills.length ? `Skills in use: ${skills.join(", ")}.` : "No skills are on."}{" "}
      {w.data.visualStyle.trim() ? "Visual style on. " : ""}
      {kinds.length ? `Reads ${kinds.join(", ")}. ` : ""}
      <Link
        href="/settings?s=voice"
        className="underline hover:text-t2"
      >
        Change in Settings
      </Link>
    </span>
  );
}

/** The model that writes for the whole app, as the string the server expects. Undefined means "use the default". */
export function useAiChoice() {
  const models = useAgentModels();
  const stored = useUi((s) => s.aiModel);
  // The gateway entry is the agent's own chat path. Writing tasks use Claude models or a chosen Hermes provider.
  const list = (models.data?.models ?? []).filter(
    (m) => m.provider === "claude" || m.id.startsWith("cli:"),
  );
  const current = list.find((m) => keyOf(m) === stored) ?? list[0];
  return {
    list,
    current,
    ai: current ? keyOf(current) : undefined,
    loading: models.isPending,
    note: models.data?.note ?? null,
  };
}

/** Picks the model for writing: scripts, storyboards and captions. Every connected provider is listed. */
export function AiModelSelect({ label = "Model" }: { label?: string }) {
  const { list, current, loading, note } = useAiChoice();
  const set = useUi((s) => s.setAiModel);
  if (!loading && !list.length)
    return (
      <span className="text-xs text-t3">
        {note ?? "No AI is connected yet. Connect one under Integrations."}
      </span>
    );
  return (
    <div className="flex flex-col gap-1">
      <Select
        label={label}
        variant="field"
        className="h-9 text-[13px]"
        value={current ? keyOf(current) : ""}
        placeholder={loading ? "Loading models…" : "Choose a model"}
        options={list.map((m) => ({ value: keyOf(m), label: m.label }))}
        onChange={set}
      />
      <SkillsInUse />
    </div>
  );
}
