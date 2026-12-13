import type { Project, Task } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { StatusPill } from "@/modules/Projects/components/badges";
import { GROUPS, dueLabel, isFinished } from "@/modules/Projects/utils/meta";

/** How far the project is: progress, tasks per status, and what needs attention. */
export function ProjectOverview({
  project,
  tasks,
  onOpen,
  onManageStatuses,
}: {
  project: Project;
  tasks: Task[];
  onOpen: (id: string) => void;
  onManageStatuses: () => void;
}) {
  const total = tasks.length;
  const done = tasks.filter((t) => isFinished(t.statusGroup)).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const late = tasks.filter((t) => dueLabel(t)?.late);
  const urgent = tasks.filter((t) => t.priority === "urgent" && !isFinished(t.statusGroup));
  const attention = [...late, ...urgent.filter((t) => !late.includes(t))].slice(0, 6);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <section
        aria-label="Progress"
        className="flex flex-col gap-4 rounded-3xl bg-s1 p-5"
      >
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs text-t3">Progress</p>
            <p className="text-[32px] font-bold leading-none">{pct}%</p>
          </div>
          <p className="text-[13px] text-t2">
            {done} of {total} tasks finished
          </p>
        </div>
        <div
          role="progressbar"
          aria-label="Tasks finished"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="flex h-2.5 overflow-hidden rounded-full bg-s3"
        >
          {project.statuses.map((s) => {
            const n = tasks.filter((t) => t.status === s.key).length;
            return n ? (
              <span
                key={s.id}
                title={`${s.name}: ${n}`}
                style={{ width: `${(n / total) * 100}%`, background: s.color }}
              />
            ) : null;
          })}
        </div>
        <ul className="flex flex-col gap-1">
          {GROUPS.map((g) => {
            const inGroup = project.statuses.filter((s) => s.group === g.value);
            if (!inGroup.length) return null;
            return inGroup.map((s) => (
              <li
                key={s.id}
                className="flex items-center gap-3 py-1"
              >
                <StatusPill
                  name={s.name}
                  color={s.color}
                  icon={s.icon}
                  group={s.group}
                />
                <span className="text-xs text-t3">{g.label}</span>
                <span className="flex-1" />
                <span className="text-[13px] font-medium">
                  {tasks.filter((t) => t.status === s.key).length}
                </span>
              </li>
            ));
          })}
        </ul>
        <div>
          <Button
            size="sm"
            icon="kanban"
            onClick={onManageStatuses}
          >
            Edit statuses
          </Button>
        </div>
      </section>

      <section
        aria-label="Needs attention"
        className="flex flex-col gap-2 rounded-3xl bg-s1 p-5"
      >
        <h2 className="text-[13px] font-semibold text-t2">Needs attention</h2>
        {attention.length === 0 ? (
          <p className="text-[13px] text-t3">
            {total === 0
              ? "No tasks yet. Add one to see what is late or urgent here."
              : "Nothing is late or urgent."}
          </p>
        ) : (
          <ul className="flex flex-col">
            {attention.map((t) => {
              const due = dueLabel(t);
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(t.id)}
                    className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left outline-none hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2"
                  >
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">
                      {t.title}
                    </span>
                    {due?.late ? (
                      <span className="shrink-0 text-xs text-red">Late since {due.text}</span>
                    ) : (
                      <span className="shrink-0 text-xs text-red">Urgent</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
