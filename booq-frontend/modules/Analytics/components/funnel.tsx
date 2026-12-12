"use client";

import { type Analytics } from "@/lib/api/types";
import { ProgressBar } from "@/components/progress/progress-bar";
import { compact } from "@/modules/Analytics/utils/helpers";

export function Funnel({ steps }: { steps: Analytics["funnel"] }) {
  const top = steps[0].value;
  return (
    <ol className="flex flex-col gap-2.5">
      {steps.map((s, i) => (
        <li
          key={s.label}
          className="flex flex-col gap-1"
        >
          <div className="flex items-center text-[13px]">
            <span className="flex-1 text-t2">{s.label}</span>
            <b>{compact(s.value)}</b>
            {i > 0 && (
              <span className="ml-2 w-12 text-right text-xs text-t3">
                {((s.value / top) * 100).toFixed(1)}%
              </span>
            )}
          </div>
          <ProgressBar
            value={s.value / top}
            height={10}
          />
        </li>
      ))}
    </ol>
  );
}
