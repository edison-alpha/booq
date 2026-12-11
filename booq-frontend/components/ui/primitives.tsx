import { Children, isValidElement, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";
import type { IconName } from "@/lib/icons";

type Tone = "gray" | "blue" | "green" | "amber" | "red" | "cyan" | "violet" | "pink";
const TONE: Record<Tone, string> = {
  gray: "var(--t3)",
  blue: "var(--color-blue2)",
  green: "var(--color-green)",
  amber: "var(--color-amber)",
  red: "var(--color-red)",
  cyan: "var(--color-cyan)",
  violet: "var(--color-violet)",
  pink: "var(--color-pink)",
};
export const toneColor = (t: Tone) => TONE[t];

const toneStyle = (t: Tone): CSSProperties => ({ ["--c" as string]: TONE[t] });

export function Chip({ tone = "gray", color, className, children }: { tone?: Tone; color?: string; className?: string; children: ReactNode }) {
  return (
    <span
      style={color ? { ["--c" as string]: color } : toneStyle(tone)}
      className={cn(
        "inline-flex h-[22px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[7px] px-2 text-xs font-medium",
        "bg-[color-mix(in_srgb,var(--c)_16%,transparent)] text-[color-mix(in_srgb,var(--c)_70%,var(--t1))]",
        className,
      )}
    >
      {children}
    </span>
  );
}


type Kind = "todo" | "progress" | "review" | "done" | "fail";
const textOf = (n: ReactNode): string => Children.toArray(n).map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : isValidElement<{ children?: ReactNode }>(c) ? textOf(c.props.children) : "")).join(" ");
const kindOf = (label: string): Kind => {
  const l = label.toLowerCase();
  if (/fail|expired|error|reject|stopped/.test(l)) return "fail";
  if (/done|publish|complete|connected|live|applied|approved|success/.test(l)) return "done";
  if (/revision|approval|review|ready|scheduled|pending|limited|waiting/.test(l)) return "review";
  if (/script|produc|render|running|connecting|research|generat|progress/.test(l)) return "progress";
  return "todo";
};

/** ClickUp-style status glyph: dashed ring, half ring, three-quarter ring, tick or cross. */
export function StatusGlyph({ label, size = 12 }: { label: string; size?: number }) {
  const k = kindOf(label);
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
      {k === "todo" && <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="2" strokeDasharray="2.6 2.4" />}
      {k === "progress" && (
        <>
          <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="2" />
          <path d="M8 4a4 4 0 0 1 0 8z" fill="currentColor" />
        </>
      )}
      {k === "review" && (
        <>
          <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="2" />
          <path d="M8 4a4 4 0 1 1-4 4h4z" fill="currentColor" />
        </>
      )}
      {k === "done" && (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path d="M5 8.2l2.1 2.1L11 6.3" stroke="var(--glyph-ink, #0b0b0b)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {k === "fail" && (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path d="M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8" stroke="var(--glyph-ink, #0b0b0b)" strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

// ClickUp-style status tag: small, uppercase, solid fill. Light fills get dark text to stay readable.
const PILL: Record<Tone, string> = {
  gray: "bg-[#6b7280] text-white",
  blue: "bg-blue text-white",
  green: "bg-green text-[#04140a]",
  amber: "bg-amber text-[#1c1200]",
  red: "bg-red text-white",
  cyan: "bg-cyan text-[#021a21]",
  violet: "bg-violet text-white",
  pink: "bg-pink text-white",
};

const PILL_BG: Record<Tone, string> = { gray: "#6b7280", blue: "var(--color-blue)", green: "var(--color-green)", amber: "var(--color-amber)", red: "var(--color-red)", cyan: "var(--color-cyan)", violet: "var(--color-violet)", pink: "var(--color-pink)" };

export function StatusPill({ tone = "gray", children, compact }: { tone?: Tone; children: ReactNode; compact?: boolean }) {
  return (
    <span style={{ ["--glyph-ink" as string]: PILL_BG[tone] }} className={cn("inline-flex shrink-0 items-center whitespace-nowrap rounded-full font-bold uppercase", compact ? "h-5 gap-1 px-2 text-[10px] tracking-[0.02em]" : "h-6 gap-1.5 px-2.5 text-[11px] tracking-[0.04em]", PILL[tone])}>
      <StatusGlyph label={textOf(children)} size={compact ? 10 : 12} />
      {children}
    </span>
  );
}

export function Dot({ tone = "gray" }: { tone?: Tone }) {
  return <i style={toneStyle(tone)} className="inline-block size-2 shrink-0 rounded-full bg-(--c)" />;
}

export function ProgressBar({ value, tone = "blue", color, height = 6 }: { value: number; tone?: Tone; color?: string; height?: number }) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className="w-full shrink-0 overflow-hidden rounded-full bg-s3"
      style={{ height }}
    >
      <i style={{ width: `${pct}%`, ...(color ? { ["--c" as string]: color } : toneStyle(tone)) }} className="block h-full rounded-full bg-(--c) transition-[width] duration-500" />
    </div>
  );
}

export function Card({ className, flush, ...rest }: HTMLAttributes<HTMLDivElement> & { flush?: boolean }) {
  return <div className={cn("flex flex-col rounded-card bg-s1", flush ? "gap-0 overflow-hidden" : "gap-3.5 p-5", className)} {...rest} />;
}

export function IconTile({ icon, size = 40, className }: { icon: IconName; size?: number; className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-xl bg-s2 text-t1", className)} style={{ width: size, height: size }}>
      <Icon name={icon} size={Math.round(size * 0.46)} />
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-skel rounded-[10px] bg-[linear-gradient(90deg,var(--s2),var(--s3),var(--s2))] bg-[length:200%_100%]",
        className,
      )}
    />
  );
}

const initials = (n: string) => (n.length <= 2 ? n.toUpperCase() : n.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase());

export function Avatar({ name, size = 32, src }: { name: string; size?: number; src?: string | null }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} width={size} height={size} className="shrink-0 rounded-full object-cover" />;
  }
  return (
    <span
      aria-label={name}
      className="inline-grid shrink-0 place-items-center rounded-full bg-blue font-semibold text-white"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {initials(name)}
    </span>
  );
}

export function PageHead({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="min-w-[min(100%,320px)] flex-1">
        <h1 className="text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-t2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const lum = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 0;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Same ClickUp-style tag as StatusPill, for stages and roles that carry their own hex colour. */
export function StatusTag({ color, children, className }: { color: string; children: ReactNode; className?: string }) {
  return (
    <span
      style={{ background: color, color: lum(color) > 0.45 ? "#0b0b0b" : "#fff", ["--glyph-ink" as string]: color }}
      className={cn("inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11px] font-bold uppercase tracking-[0.04em]", className)}
    >
      <StatusGlyph label={textOf(children)} />
      {children}
    </span>
  );
}
