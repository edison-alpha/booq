"use client";

import { useId } from "react";
import { LOGOS } from "@/lib/logos";
import { cn } from "@/lib/cn";

/** Platform or provider mark. The SVGs carry internal ids, so each instance gets its own prefix. */
export function Logo({
  name,
  size = 20,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const key = `l${useId().replace(/\W/g, "")}_`;
  const svg = (LOGOS[name] ?? LOGOS.MCP ?? "")
    .replace(/id="([^"]+)"/g, `id="${key}$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${key}$1)`)
    .replace(/href="#([^"]+)"/g, `href="#${key}$1"`);
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cn("inline-block shrink-0 leading-none [&>svg]:size-full", className)}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
