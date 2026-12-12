"use client";

import * as Popover from "@radix-ui/react-popover";
import { PLATFORMS } from "@/lib/api/types";
import { ChipButton } from "@/components/button/chip-button";
import { Checkbox } from "@/components/checkbox/checkbox";
import { SearchInput } from "@/components/input/search-input";
import { Icon } from "@/components/icon/icon";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Select } from "@/components/select/select";
import type { PipelineFilters } from "@/modules/Pipeline/hooks/usePipelineBoard";
import { GROUPS } from "@/modules/Pipeline/utils/constant";

type Props = {
  f: PipelineFilters;
  seriesNames: string[];
  memberNames: string[];
  showGroup: boolean;
};

export function PipelineFilterBar({ f, seriesNames, memberNames, showGroup }: Props) {
  const { platforms, setPlatforms } = f;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        label="Series"
        value={f.series}
        onChange={f.setSeries}
        options={["All series", ...seriesNames]}
      />
      <Select
        label="Owner"
        value={f.owner}
        onChange={f.setOwner}
        options={["All owners", ...memberNames]}
      />
      <Popover.Root>
        <Popover.Trigger asChild>
          <ChipButton active={platforms.length > 0}>
            {platforms.length ? `${platforms.length} platforms` : "All platforms"}
            <Icon
              name="chevronDown"
              size={14}
              className="text-t3"
            />
          </ChipButton>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            sideOffset={6}
            align="start"
            className="z-[80] w-56 dd"
          >
            {PLATFORMS.map((p) => (
              <label
                key={p}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] hover:bg-s4"
              >
                <Checkbox
                  label={p}
                  checked={platforms.includes(p)}
                  onChange={(on) =>
                    setPlatforms(on ? [...platforms, p] : platforms.filter((x) => x !== p))
                  }
                />
                <PlatformLogos
                  platforms={[p]}
                  size={16}
                />
                {p}
              </label>
            ))}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <ChipButton
        active={f.dueThisWeek}
        onClick={() => f.setDueThisWeek((v) => !v)}
      >
        Due this week
      </ChipButton>
      <ChipButton
        active={f.hasRevisions}
        icon="undo"
        onClick={() => f.setHasRevisions((v) => !v)}
      >
        Has revisions
      </ChipButton>
      <span className="flex-1" />
      {showGroup && (
        <>
          <span className="hidden text-[13px] text-t3 md:inline">Group by</span>
          <Select
            label="Group by"
            value={f.group}
            onChange={f.setGroup}
            options={[...GROUPS]}
          />
        </>
      )}
      <SearchInput
        label="Search cards"
        placeholder="Search cards"
        value={f.query}
        onChange={(e) => f.setQuery(e.target.value)}
        className="w-52"
        inputClassName="bg-s1"
      />
    </div>
  );
}
