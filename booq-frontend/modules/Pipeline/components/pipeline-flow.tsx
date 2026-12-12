import Link from "next/link";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/icon/icon";
import type { IconName } from "@/lib/icons";

export type FlowStep = { title: string; icon: IconName; hint: string; href: string };

/** Five-step workflow strip linking to each studio. The second step is highlighted as the current one. */
export function PipelineFlow({ steps }: { steps: FlowStep[] }) {
  return (
    <nav
      aria-label="Workflow"
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"
    >
      {steps.map((s, i) => (
        <Link
          key={s.title}
          href={s.href}
          className={cn(
            "flex items-center gap-3 rounded-2xl bg-s1 p-3 transition hover:bg-s2",
            i === 1 && "ring-1 ring-blue",
          )}
        >
          <span
            className={cn(
              "grid size-8 place-items-center rounded-xl",
              i === 1 ? "bg-blue text-white" : "bg-s3 text-t2",
            )}
          >
            <Icon
              name={s.icon}
              size={16}
            />
          </span>
          <span className="flex flex-1 flex-col">
            <b className="text-[13px]">{s.title}</b>
            <span className="text-xs text-t3">{s.hint}</span>
          </span>
          {i < steps.length - 1 && (
            <Icon
              name="chevronRight"
              size={14}
              className="text-t3"
            />
          )}
        </Link>
      ))}
    </nav>
  );
}
