import { PLATFORMS } from "@/lib/api/types";
import { ChipButton } from "@/components/button/chip-button";
import { SearchInput } from "@/components/input/search-input";
import { Select } from "@/components/select/select";
import { Tabs } from "@/components/tabs/tabs";
import type { RangeKey } from "@/modules/Jobs/@types/type";
import type { useJobFilters } from "@/modules/Jobs/hooks/useJobFilters";
import { ALL_PLATFORMS, ALL_TYPES, RANGES, TABS, TYPE } from "@/modules/Jobs/utils/constant";

type Filters = ReturnType<typeof useJobFilters>;

const TYPE_OPTIONS = [ALL_TYPES, ...new Set(Object.values(TYPE).map((t) => t.label))];

export function JobsToolbar({ f, meName }: { f: Filters; meName: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3 p-5 pb-4">
      {f.view === "list" ? (
        <Tabs
          label="Filter status"
          value={f.tab}
          onChange={f.setTab}
          items={TABS.map((t) => ({ value: t.id, label: t.label, count: f.counts[t.id] }))}
        />
      ) : (
        <ChipButton
          icon="user"
          active={f.owner === meName}
          onClick={() => f.setOwner(f.owner === meName ? "All owners" : meName)}
        >
          Only mine
        </ChipButton>
      )}
      <span className="flex-1" />
      <Select
        label="Type"
        value={f.type}
        onChange={f.setType}
        options={TYPE_OPTIONS}
      />
      <Select
        label="Platform"
        value={f.platform}
        onChange={f.setPlatform}
        options={[ALL_PLATFORMS, ...PLATFORMS]}
      />
      <Select
        label="Range"
        value={f.range}
        onChange={f.setRange}
        options={Object.keys(RANGES) as RangeKey[]}
      />
      <SearchInput
        label="Search jobs"
        placeholder="Search jobs"
        value={f.search}
        onChange={(e) => f.setSearch(e.target.value)}
        className="w-56"
        inputClassName="h-9 text-[13px]"
      />
    </div>
  );
}
