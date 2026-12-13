"use client";

import { Button, TextButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { OptionList } from "@/components/pickers/option-list";
import { Popover } from "@/components/popover/popover";
import { useMembers } from "@/lib/api/resources";
import { cn } from "@/lib/cn";
import { PriorityGlyph } from "@/modules/Projects/components/task-pickers";
import { PRIORITY } from "@/modules/Projects/utils/meta";
import { Logo } from "@/components/icon/logo";
import { vocabulary } from "@/modules/Projects/utils/publish";
import {
  CLEAR_FILTERS,
  NOT_PUBLISHED,
  NO_TOPIC,
  filterCount,
  GROUP_OPTIONS,
  SORT_OPTIONS,
  type GroupBy,
  type SortBy,
  type TaskView,
} from "@/modules/Projects/utils/view";
import { PLATFORMS, type Task, type TaskPriority } from "@/lib/api/types";

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

/** Filter, sort and group controls for the list view. */
export function TaskToolbar({
  view,
  onChange,
  hideGroup,
  tasks = [],
}: {
  view: TaskView;
  onChange: (v: TaskView) => void;
  hideGroup?: boolean;
  /** The tasks being shown, so the filter can offer their topics and tags. */
  tasks?: Task[];
}) {
  const members = useMembers();
  const vocab = vocabulary(tasks);
  const active = filterCount(view);
  const sortLabel = SORT_OPTIONS.find((o) => o.value === view.sort)?.label;
  const groupLabel = GROUP_OPTIONS.find((o) => o.value === view.group)?.label;
  return (
    <>
      <Popover
        width={280}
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
        <div className="my-1 h-px bg-line" />
        <OptionList
          header="Platform"
          selected={view.platforms}
          onPick={(id) => onChange({ ...view, platforms: toggle(view.platforms, id) })}
          options={[
            ...PLATFORMS.map((p) => ({
              id: p,
              label: p,
              leading: (
                <Logo
                  name={p}
                  size={16}
                />
              ),
            })),
            { id: NOT_PUBLISHED, label: "Not published" },
          ]}
        />
        {vocab.topics.length > 0 && (
          <>
            <div className="my-1 h-px bg-line" />
            <OptionList
              header="Topic"
              selected={view.topics}
              onPick={(id) => onChange({ ...view, topics: toggle(view.topics, id) })}
              options={[
                ...vocab.topics.map((t) => ({ id: t, label: t })),
                { id: NO_TOPIC, label: "No topic" },
              ]}
            />
          </>
        )}
        {vocab.tags.length > 0 && (
          <>
            <div className="my-1 h-px bg-line" />
            <OptionList
              header="Tags"
              selected={view.tags}
              onPick={(id) => onChange({ ...view, tags: toggle(view.tags, id) })}
              options={vocab.tags.map((t) => ({ id: t, label: t }))}
            />
          </>
        )}
        {active > 0 && (
          <TextButton
            className="m-1"
            onClick={() => onChange({ ...view, ...CLEAR_FILTERS })}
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
  if (!filterCount(view)) return null;
  return (
    <p className="flex items-center gap-1.5 text-xs text-t3">
      <Icon
        name="filter"
        size={13}
      />
      Showing tasks matching your filters.
      <TextButton onClick={() => onChange({ ...view, ...CLEAR_FILTERS })}>Clear</TextButton>
    </p>
  );
}
