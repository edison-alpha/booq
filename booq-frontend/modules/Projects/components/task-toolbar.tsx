"use client";

import { Button, TextButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { OptionList } from "@/components/pickers/option-list";
import { Popover } from "@/components/popover/popover";
import { useMembers } from "@/lib/api/resources";
import { cn } from "@/lib/cn";
import { PriorityGlyph } from "@/modules/Projects/components/task-pickers";
import { PRIORITY } from "@/modules/Projects/utils/meta";
import {
  GROUP_OPTIONS,
  SORT_OPTIONS,
  type GroupBy,
  type SortBy,
  type TaskView,
} from "@/modules/Projects/utils/view";
import type { TaskPriority } from "@/lib/api/types";

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

/** Filter, sort and group controls for the list view. */
export function TaskToolbar({
  view,
  onChange,
  hideGroup,
}: {
  view: TaskView;
  onChange: (v: TaskView) => void;
  hideGroup?: boolean;
}) {
  const members = useMembers();
  const active = view.assignees.length + view.priorities.length;
  const sortLabel = SORT_OPTIONS.find((o) => o.value === view.sort)?.label;
  const groupLabel = GROUP_OPTIONS.find((o) => o.value === view.group)?.label;
  return (
    <>
      <Popover
        width={260}
        trigger={
          <Button
            size="sm"
            icon="filter"
            className={cn(active > 0 && "bg-blue/20 text-blue2")}
          >
            Filter{active ? ` · ${active}` : ""}
          </Button>
        }
      >
        <OptionList
          header="Priority"
          selected={view.priorities}
          onPick={(id) => onChange({ ...view, priorities: toggle(view.priorities, id) })}
          options={PRIORITY.map((p) => ({
            id: p.value,
            label: p.label,
            leading: <PriorityGlyph priority={p.value as TaskPriority} />,
          }))}
        />
        <div className="my-1 h-px bg-line" />
        <OptionList
          header="Assignee"
          selected={view.assignees}
          onPick={(id) => onChange({ ...view, assignees: toggle(view.assignees, id) })}
          options={[
            { id: "none", label: "Unassigned" },
            ...(members.data?.data ?? []).map((m) => ({ id: m.id, label: m.name })),
          ]}
        />
        {active > 0 && (
          <TextButton
            className="m-1"
            onClick={() => onChange({ ...view, assignees: [], priorities: [] })}
          >
            Clear filters
          </TextButton>
        )}
      </Popover>
      <Popover
        width={190}
        trigger={
          <Button
            size="sm"
            icon="sort"
          >
            Sort: {sortLabel}
          </Button>
        }
      >
        {(close) => (
          <OptionList
            selected={[view.sort]}
            onPick={(id) => {
              onChange({ ...view, sort: id as SortBy });
              close();
            }}
            options={SORT_OPTIONS.map((o) => ({ id: o.value, label: o.label }))}
          />
        )}
      </Popover>
      {!hideGroup && (
        <Popover
          width={190}
          trigger={
            <Button
              size="sm"
              icon="layers"
            >
              Group: {groupLabel}
            </Button>
          }
        >
          {(close) => (
            <OptionList
              selected={[view.group]}
              onPick={(id) => {
                onChange({ ...view, group: id as GroupBy });
                close();
              }}
              options={GROUP_OPTIONS.map((o) => ({ id: o.value, label: o.label }))}
            />
          )}
        </Popover>
      )}
    </>
  );
}

export function ActiveFilters({
  view,
  onChange,
}: {
  view: TaskView;
  onChange: (v: TaskView) => void;
}) {
  if (!view.assignees.length && !view.priorities.length) return null;
  return (
    <p className="flex items-center gap-1.5 text-xs text-t3">
      <Icon
        name="filter"
        size={13}
      />
      Showing tasks matching your filters.
      <TextButton onClick={() => onChange({ ...view, assignees: [], priorities: [] })}>
        Clear
      </TextButton>
    </p>
  );
}
