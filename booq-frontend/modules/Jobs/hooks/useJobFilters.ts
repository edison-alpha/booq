import { useMemo, useState } from "react";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import type { Job, JobStatus } from "@/lib/api/types";
import type { RangeKey } from "@/modules/Jobs/@types/type";
import {
  ALL_PLATFORMS,
  ALL_TYPES,
  PAGE,
  RANGES,
  TABS,
  TYPE,
  VIEWS,
} from "@/modules/Jobs/utils/constant";

/** Filter, tab and view state for the jobs page, plus the filtered lists derived from it. */
export function useJobFilters(jobs: Job[] | undefined, meName: string) {
  const [tab, setTab] = useQueryState(
    "tab",
    parseAsStringLiteral(TABS.map((t) => t.id)).withDefault("all"),
  );
  const [view, setView] = useQueryState("view", parseAsStringLiteral(VIEWS).withDefault("list"));
  const [search, setSearch] = useQueryState("q", parseAsString.withDefault(""));
  const [type, setType] = useState<string>(ALL_TYPES);
  const [platform, setPlatform] = useState<string>(ALL_PLATFORMS);
  const [range, setRange] = useState<RangeKey>("Last 7 days");
  const [owner, setOwner] = useState("All owners");
  const [limit, setLimit] = useState(PAGE);

  const filtered = useMemo(() => {
    const cutoff = Date.now() - RANGES[range] * 86_400_000;
    const term = search.trim().toLowerCase();
    return (jobs ?? []).filter((j) => {
      if (new Date(j.updatedAt).getTime() < cutoff) return false;
      if (type !== ALL_TYPES && TYPE[j.type].label !== type) return false;
      if (platform !== ALL_PLATFORMS && !j.platforms.includes(platform as never)) return false;
      if (owner === meName && j.requestedBy !== "user") return false;
      if (owner === "Agent" && j.requestedBy !== "agent") return false;
      if (term && !`${j.shortTitle ?? ""} ${j.displayId}`.toLowerCase().includes(term))
        return false;
      return true;
    });
  }, [jobs, range, type, platform, owner, search, meName]);

  const counts = useMemo(
    () =>
      Object.fromEntries(
        TABS.map((t) => [
          t.id,
          filtered.filter((j) => !t.match || (t.match as readonly JobStatus[]).includes(j.status))
            .length,
        ]),
      ) as Record<(typeof TABS)[number]["id"], number>,
    [filtered],
  );
  const shown = useMemo(() => {
    const match = TABS.find((t) => t.id === tab)?.match as readonly JobStatus[] | null | undefined;
    return filtered.filter((j) => !match || match.includes(j.status));
  }, [filtered, tab]);

  return {
    tab,
    setTab: (v: typeof tab) => {
      void setTab(v);
      setLimit(PAGE);
    },
    view,
    setView: (v: typeof view) => void setView(v),
    search,
    setSearch: (v: string) => void setSearch(v || null),
    type,
    setType,
    platform,
    setPlatform,
    range,
    setRange,
    owner,
    setOwner,
    limit,
    showMore: () => setLimit((l) => l + PAGE),
    filtered,
    shown,
    counts,
  };
}
