"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useState } from "react";
import { STAGES, type Stage } from "@/lib/api/types";
import { useUi } from "@/lib/stores/ui-store";
import { Button } from "@/components/button/button";
import { Segmented } from "@/components/tabs/segmented";
import { PageHead } from "@/components/layout/page-head";
import { BoardSkeleton } from "@/components/loading/board-skeleton";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { AutomationsDialog } from "@/modules/Pipeline/components/automations-dialog";
import { ListView } from "@/modules/Pipeline/components/list-view";
import { NewShortDialog } from "@/modules/Pipeline/components/new-short-dialog";
import { PipelineBoard } from "@/modules/Pipeline/components/pipeline-board";
import { PipelineFilterBar } from "@/modules/Pipeline/components/pipeline-filters";
import { PipelineFlow, type FlowStep } from "@/modules/Pipeline/components/pipeline-flow";
import { Timeline } from "@/modules/Pipeline/components/timeline";
import { usePipelineBoard } from "@/modules/Pipeline/hooks/usePipelineBoard";
import { VIEWS, VIEW_HINT, VIEW_OPTIONS } from "@/modules/Pipeline/utils/constant";

export function Pipeline() {
  const board = usePipelineBoard();
  const openModal = useUi((u) => u.openModal);
  const [view, setView] = useQueryState("view", parseAsStringLiteral(VIEWS).withDefault("board"));
  const [newShortStage, setNewShortStage] = useState<Stage | null>(null);
  const [automations, setAutomations] = useState(false);
  const { query: q, shorts, filtered, jobs, countIn } = board;

  const steps: FlowStep[] = [
    {
      title: "Script Studio",
      icon: "script",
      hint: `${countIn("Scripting")} drafts`,
      href: "/script",
    },
    { title: "Jobs", icon: "jobs", hint: `${board.runningJobs} rendering`, href: "/jobs" },
    {
      title: "Composer",
      icon: "send",
      hint: `${countIn("Ready to post")} ready`,
      href: "/composer",
    },
    {
      title: "Calendar",
      icon: "calendar",
      hint: `${countIn("Scheduled")} scheduled`,
      href: "/calendar",
    },
    { title: "Analytics", icon: "chart", hint: `${countIn("Published")} live`, href: "/analytics" },
  ];

  return (
    <>
      <PageHead
        title="Content pipeline"
        subtitle={`${shorts.length} shorts moving from idea to published. ${VIEW_HINT[view]}`}
        actions={
          <>
            <Segmented
              label="View"
              value={view}
              onChange={(v) => void setView(v)}
              options={VIEW_OPTIONS}
            />

            <Button
              icon="zap"
              onClick={() => setAutomations(true)}
            >
              Automations
            </Button>
          </>
        }
      />

      <PipelineFlow steps={steps} />

      <PipelineFilterBar
        f={board.filters}
        seriesNames={board.seriesNames}
        memberNames={board.memberNames}
        showGroup={view === "board"}
      />

      {q.isPending && <BoardSkeleton cols={STAGES.length} />}
      {q.isError && (
        <ErrorState
          message={q.error.message}
          onRetry={() => q.refetch()}
        />
      )}
      {q.isSuccess && !shorts.length && (
        <EmptyState
          icon="kanban"
          title="No shorts yet"
          hint="Start with one idea. New shorts land in the Ideas column."
          action={
            <Button
              variant="primary"
              icon="plus"
              onClick={() => openModal("newshort")}
            >
              New short
            </Button>
          }
        />
      )}
      {q.isSuccess && !!shorts.length && !filtered.length && (
        <EmptyState
          icon="search"
          title="Nothing matches"
          hint="Clear a filter or change the search."
        />
      )}

      {q.isSuccess && !!filtered.length && view === "board" && (
        <PipelineBoard
          board={board}
          jobs={jobs}
          byStage={board.filters.group === "Stage"}
          onAdd={setNewShortStage}
        />
      )}
      {q.isSuccess && !!filtered.length && view === "list" && (
        <ListView
          shorts={filtered}
          jobs={jobs}
          onAdd={setNewShortStage}
        />
      )}
      {q.isSuccess && !!filtered.length && view === "timeline" && <Timeline shorts={filtered} />}

      <NewShortDialog
        stage={newShortStage}
        onClose={() => setNewShortStage(null)}
      />

      <AutomationsDialog
        open={automations}
        onClose={() => setAutomations(false)}
      />
    </>
  );
}
