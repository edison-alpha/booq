"use client";

import { Logo } from "@/components/icon/logo";
import type { TaskPublication } from "@/lib/api/types";

/** Platform logos for a task: bright once it is live there, dim while it is only planned. */
export function PlatformMarks({
  publications,
  size = 15,
}: {
  publications: TaskPublication[];
  size?: number;
}) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      {publications.map((p) => (
        <span
          key={p.platform}
          title={`${p.platform}: ${p.state === "published" ? "published" : "planned"}`}
          className={p.state === "published" ? undefined : "opacity-35 grayscale"}
        >
          <Logo
            name={p.platform}
            size={size}
          />
        </span>
      ))}
    </span>
  );
}
