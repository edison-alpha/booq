"use client";

import { Logo } from "@/components/icon/logo";

export function PlatformLogos({
  platforms,
  size = 14,
}: {
  platforms: readonly string[];
  size?: number;
}) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      {platforms.map((p) => (
        <Logo
          key={p}
          name={p}
          size={size}
        />
      ))}
    </span>
  );
}
