"use client";

import { addCollection, Icon as Iconify } from "@iconify/react";
import { useId } from "react";
import solar from "@/lib/solar-subset.json";
import { ICON_MAP, type IconName } from "@/lib/icons";
import { LOGOS } from "@/lib/logos";
import { cn } from "@/lib/cn";

addCollection(solar as Parameters<typeof addCollection>[0], "solar");

/** Agent robot: the antenna and eyes animate on hover and press (see .rb-* in globals.css). */
function Robot({ size, className }: { size: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cn("rb-svg shrink-0", className)} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <g className="rb-ant"><path d="M12 6.5V4" /><circle cx="12" cy="3" r="1.1" fill="currentColor" stroke="none" /></g>
      <rect x="4.5" y="6.5" width="15" height="12.5" rx="4" />
      <path d="M2.5 11.5v3M21.5 11.5v3" />
      <g className="rb-eyes" fill="currentColor" stroke="none"><circle cx="9.3" cy="12" r="1.35" /><circle cx="14.7" cy="12" r="1.35" /></g>
      <path className="rb-mouth" d="M10 15.6h4" />
    </svg>
  );
}

/** Outline glyphs from the design file that Solar has no match for (agent mode gauge, composer mic). */
export function OutlineIcon({ name, size = 18, className }: { name: "gauge" | "mic"; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cn("shrink-0", className)} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {name === "gauge" ? (
        <>
          <path d="M4.5 16.5a8 8 0 1 1 15 0" />
          <path d="M12 13l3.5-4" />
          <circle cx="12" cy="13.5" r="1.2" />
        </>
      ) : (
        <>
          <rect x="9" y="3.5" width="6" height="11" rx="3" />
          <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" />
        </>
      )}
    </svg>
  );
}

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  if (name === "bot") return <Robot size={size} className={className} />;
  if (name === "plus" || name === "close") {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={cn("shrink-0", className)} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d={name === "plus" ? "M12 5v14M5 12h14" : "M6 6l12 12M18 6L6 18"} />
      </svg>
    );
  }
  return <Iconify icon={`solar:${ICON_MAP[name]}`} width={size} height={size} className={cn("shrink-0", className)} aria-hidden />;
}

/** Platform or provider mark. The SVGs carry internal ids, so each instance gets its own prefix. */
export function Logo({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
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

export function PlatformLogos({ platforms, size = 14 }: { platforms: readonly string[]; size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      {platforms.map((p) => (
        <Logo key={p} name={p} size={size} />
      ))}
    </span>
  );
}
