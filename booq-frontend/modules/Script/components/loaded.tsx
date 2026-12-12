"use client";

import { useScriptVersions } from "@/lib/api/script";
import type { useShort } from "@/lib/api/hooks";
import { ErrorState } from "@/components/empty/error-state";
import { PageHead } from "@/components/layout/page-head";
import { Segmented } from "@/components/tabs/segmented";
import { Select } from "@/components/select/select";
import { Skeleton } from "@/components/loading/skeleton";
import { SCRIPT_VIEWS, type Step, TABS } from "@/modules/Script/utils/constant";
import { Draft } from "@/modules/Script/components/draft";
import { StoryboardTab } from "@/modules/Script/components/storyboard";
import { ReferencesTab } from "@/modules/Script/components/references";
import { AudioTab } from "@/modules/Script/components/audio";
import { FlowRail, ProduceStep, StepNav } from "@/modules/Script/components/flow";

export function Loaded({
  short,
  shorts,
  onPick,
  tab,
  setTab,
}: {
  short: NonNullable<ReturnType<typeof useShort>["data"]>;
  shorts: { id: string; title: string }[];
  onPick: (id: string) => void;
  tab: (typeof TABS)[number];
  setTab: (t: (typeof TABS)[number]) => void;
}) {
  const script = useScriptVersions(short.id);
  const versions = script.data?.data ?? [];
  const beats = versions[0]?.beats ?? short.script;
  const inScript = (SCRIPT_VIEWS as readonly string[]).includes(tab);
  const step: Step = inScript ? "Draft" : (tab as Step);

  return (
    <>
      <PageHead
        title={`Script: ${short.title}`}
        subtitle={
          versions[0] ? `Version ${versions[0].version} by ${versions[0].author}` : "No script yet"
        }
        actions={
          <>
            <Segmented
              label="Script views"
              value={inScript ? (tab as (typeof SCRIPT_VIEWS)[number]) : "Draft"}
              onChange={setTab}
              options={[
                { value: "Draft", label: "Draft" },
                { value: "Versions", label: `Versions ${versions.length}` },
              ]}
            />
            <Select
              label="Short"
              value={short.id}
              onChange={onPick}
              className="max-w-64"
              options={shorts.map((s) => ({
                value: s.id,
                label: `Short: ${s.title.slice(0, 22)}`,
              }))}
            />
          </>
        }
      />

      <FlowRail
        shortId={short.id}
        beats={beats}
        step={step}
        onStep={(x) => setTab(x)}
      />
      {tab === "References" && (
        <>
          <ReferencesTab shortId={short.id} />
          <StepNav
            step="References"
            onStep={(x) => setTab(x)}
          />
        </>
      )}
      {tab === "Storyboard" && (
        <>
          <StoryboardTab
            shortId={short.id}
            targetSec={short.lengthSec}
          />
          <StepNav
            step="Storyboard"
            onStep={(x) => setTab(x)}
          />
        </>
      )}
      {tab === "Audio" && (
        <>
          <AudioTab
            shortId={short.id}
            beats={beats}
          />
          <StepNav
            step="Audio"
            onStep={(x) => setTab(x)}
          />
        </>
      )}
      {tab === "Produce" && (
        <>
          <ProduceStep
            shortId={short.id}
            beats={beats}
            onStep={(x) => setTab(x)}
          />
          <StepNav
            step="Produce"
            onStep={(x) => setTab(x)}
          />
        </>
      )}
      {inScript && script.isPending && <Skeleton className="h-96" />}
      {inScript && script.error && (
        <ErrorState
          message={script.error.message}
          onRetry={() => void script.refetch()}
        />
      )}
      {inScript && !script.isPending && !script.error && (
        <>
          <Draft
            lengthSec={short.lengthSec}
            shortId={short.id}
            title={short.title}
            versions={versions}
            view={tab as "Draft" | "Versions"}
          />
          {tab === "Draft" && versions.length > 0 && (
            <StepNav
              step="Draft"
              onStep={(x) => setTab(x)}
            />
          )}
        </>
      )}
    </>
  );
}
