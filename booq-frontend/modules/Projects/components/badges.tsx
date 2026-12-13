import type { StatusGroup, TaskPriority } from "@/lib/api/types";
import { StatusGlyph } from "@/components/icon/status-glyph";
import { Icon } from "@/components/icon/icon";
import { priorityOf } from "@/modules/Projects/utils/meta";

/** A status with the colour its project gave it. */
export function StatusPill({
  name,
  color,
  icon,
  group,
  className,
}: {
  name: string;
  color: string;
  icon?: string;
  group?: StatusGroup;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex h-6 max-w-full items-center gap-1.5 truncate rounded-md px-2 text-xs font-semibold ${className ?? ""}`}
      style={{ background: `${color}26`, color }}
    >
      {group ? (
        <StatusGlyph
          icon={icon}
          group={group}
          color={color}
          size={14}
        />
      ) : (
        <i
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full"
          style={{ background: color }}
        />
      )}
      <span className="truncate">{name}</span>
    </span>
  );
}

/** A flag in the colour of the priority, with the name beside it when `label` is set. */
export function PriorityFlag({ priority, label }: { priority: TaskPriority; label?: boolean }) {
  const p = priorityOf(priority);
  return (
    <span
      className="inline-flex items-center gap-1 text-xs font-medium"
      style={{ color: p.color }}
      title={`${p.label} priority`}
    >
      <Icon
        name="flag"
        size={14}
      />
      {label ? p.label : <span className="sr-only">{p.label} priority</span>}
    </span>
  );
}
