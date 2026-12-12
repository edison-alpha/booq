import { useMemo, useState } from "react";
import {
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { isThisWeek } from "date-fns";
import { toast } from "sonner";
import { useJobs, useMoveShort, useShorts } from "@/lib/api/hooks";
import { useMembers } from "@/lib/api/resources";
import { STAGES, type Platform, type Short, type Stage } from "@/lib/api/types";
import { C, SERIES_COLOR, STAGE_COLOR } from "@/lib/pipeline-meta";
import type { Col } from "@/modules/Pipeline/@types/type";
import type { GROUPS } from "@/modules/Pipeline/utils/constant";

/** Data, filters, grouping and drag-and-drop for the pipeline board, list and timeline. */
export function usePipelineBoard() {
  const shortsQ = useShorts();
  const jobsQ = useJobs();
  const members = useMembers();
  const move = useMoveShort();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const [series, setSeries] = useState("All series");
  const [owner, setOwner] = useState("All owners");
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [dueThisWeek, setDueThisWeek] = useState(false);
  const [hasRevisions, setHasRevisions] = useState(false);
  const [group, setGroup] = useState<(typeof GROUPS)[number]>("Stage");
  const [query, setQuery] = useState("");
  const [dragging, setDragging] = useState<Short | null>(null);

  const shorts = useMemo(() => shortsQ.data?.data ?? [], [shortsQ.data]);
  const memberList = useMemo(() => members.data?.data ?? [], [members.data]);
  const jobs = useMemo(() => new Map((jobsQ.data?.data ?? []).map((j) => [j.id, j])), [jobsQ.data]);

  const filtered = useMemo(
    () =>
      shorts.filter((s) => {
        if (series !== "All series" && s.series !== series) return false;
        if (owner !== "All owners") {
          const m = memberList.find((x) => x.name === owner);
          if (!m || !s.owners.includes(m.id)) return false;
        }
        if (platforms.length && !s.platforms.some((p) => platforms.includes(p))) return false;
        if (query && !s.title.toLowerCase().includes(query.toLowerCase())) return false;
        if (dueThisWeek && !(s.dueDate && isThisWeek(new Date(s.dueDate), { weekStartsOn: 1 })))
          return false;
        if (
          hasRevisions &&
          !(s.revisionNote || (s.currentJobId && (jobs.get(s.currentJobId)?.revisionNo ?? 1) > 1))
        )
          return false;
        return true;
      }),
    [shorts, series, owner, platforms, query, dueThisWeek, hasRevisions, jobs, memberList],
  );

  const seriesNames = useMemo(
    () => [...new Set(shorts.map((s) => s.series).filter(Boolean))] as string[],
    [shorts],
  );

  const columns: Col[] = useMemo(() => {
    if (group === "Series")
      return seriesNames.map((n) => ({
        key: n,
        label: n,
        color: SERIES_COLOR[n] ?? C.gray,
        items: filtered.filter((s) => s.series === n),
        droppable: false,
      }));
    if (group === "Owner")
      return memberList.map((m) => ({
        key: m.id,
        label: m.name,
        color: C.blue,
        items: filtered.filter((s) => s.owners.includes(m.id)),
        droppable: false,
      }));
    return STAGES.map((st) => ({
      key: st,
      label: st,
      color: STAGE_COLOR[st],
      items: filtered.filter((s) => s.stage === st),
      droppable: true,
    }));
  }, [group, filtered, seriesNames, memberList]);

  const onDragStart = (e: DragStartEvent) =>
    setDragging(shorts.find((s) => s.id === e.active.id) ?? null);
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    const to = e.over?.id as Stage | undefined;
    const s = shorts.find((x) => x.id === e.active.id);
    if (!s || !to || s.stage === to || !STAGES.includes(to)) return;
    move.mutate({ id: s.id, stage: to }, { onError: (err) => toast.error(err.message) });
  };

  const countIn = (stage: Stage) => shorts.filter((s) => s.stage === stage).length;

  return {
    query: shortsQ,
    shorts,
    filtered,
    jobs,
    columns,
    seriesNames,
    memberNames: memberList.map((m) => m.name),
    sensors,
    dragging,
    onDragStart,
    onDragEnd,
    cancelDrag: () => setDragging(null),
    countIn,
    runningJobs: [...jobs.values()].filter((j) => j.status === "running").length,
    filters: {
      series,
      setSeries,
      owner,
      setOwner,
      platforms,
      setPlatforms,
      dueThisWeek,
      setDueThisWeek,
      hasRevisions,
      setHasRevisions,
      group,
      setGroup,
      query,
      setQuery,
    },
  };
}

export type PipelineFilters = ReturnType<typeof usePipelineBoard>["filters"];
