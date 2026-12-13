import type { StatusGroup, TaskPriority } from "@/lib/api/types";
import { StatusGlyph } from "@/components/icon/status-glyph";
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

const BARS: Record<TaskPriority, number> = { low: 1, medium: 2, high: 3, urgent: 4 };

/** Signal strength: the more urgent the task, the more bars are lit. */
export function SignalBars({ priority, size = 14 }: { priority: TaskPriority; size?: number }) {
  const lit = BARS[priority];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      fill="currentColor"
      aria-hidden
      className="shrink-0"
    >
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={i * 3.6}
          y={13 - (i + 1) * 3}
          width={2.4}
          height={(i + 1) * 3}
          rx={0.8}
          opacity={i < lit ? 1 : 0.25}
        />
      ))}
    </svg>
  );
}

/** Signal bars in the colour of the priority, with the name beside it when `label` is set. */
export function PriorityFlag({ priority, label }: { priority: TaskPriority; label?: boolean }) {
  const p = priorityOf(priority);
  return (
    <span
      className="inline-flex items-center gap-1 text-xs font-medium"
      style={{ color: p.color }}
      title={`${p.label} priority`}
    >
      <SignalBars priority={priority} />
      {label ? p.label : <span className="sr-only">{p.label} priority</span>}
    </span>
  );
}
