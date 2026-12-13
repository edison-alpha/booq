import type { StatusGroup } from "@/lib/api/types";

/** The icons a status can use. An empty key means the default for its group. */
export const STATUS_GLYPHS = [
  { key: "dashed", label: "Not started" },
  { key: "ring", label: "Open" },
  { key: "quarter", label: "Started" },
  { key: "half", label: "In progress" },
  { key: "threeq", label: "Nearly done" },
  { key: "pause", label: "Paused" },
  { key: "flag", label: "Flagged" },
  { key: "star", label: "Starred" },
  { key: "check", label: "Done" },
  { key: "closed", label: "Closed" },
] as const;

export const defaultGlyph = (group: StatusGroup) =>
  group === "backlog" ? "dashed" : group === "active" ? "half" : "check";

/** A status icon drawn in the colour of its status. */
export function StatusGlyph({
  icon,
  group,
  color,
  size = 16,
}: {
  icon?: string;
  group: StatusGroup;
  color: string;
  size?: number;
}) {
  const kind = icon || defaultGlyph(group);
  const ring = (
    <circle
      cx="7"
      cy="7"
      r="5.4"
      fill="none"
      stroke={color}
      strokeWidth="1.5"
      strokeDasharray={kind === "dashed" ? "1.9 2.1" : undefined}
    />
  );
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      aria-hidden="true"
      className="shrink-0"
    >
      {(kind === "check" || kind === "closed") && (
        <>
          <circle
            cx="7"
            cy="7"
            r="6.2"
            fill={color}
          />
          <path
            d={kind === "check" ? "M4.4 7.2 6.2 9 9.7 5.3" : "M5 5l4 4M9 5l-4 4"}
            fill="none"
            stroke="var(--s1)"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {kind === "flag" && (
        <path
          d="M3.5 12V2.5M3.5 3h7l-1.6 2.6L10.5 8h-7"
          fill={color}
          stroke={color}
          strokeWidth="1.3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {kind === "star" && (
        <path
          d="M7 1.6l1.6 3.4 3.7.5-2.7 2.5.7 3.7L7 9.9l-3.3 1.8.7-3.7L1.7 5.5l3.7-.5z"
          fill={color}
        />
      )}
      {["dashed", "ring", "quarter", "half", "threeq", "pause"].includes(kind) && ring}
      {kind === "quarter" && (
        <path
          d="M7 7V3.4A3.6 3.6 0 0 1 10.6 7Z"
          fill={color}
        />
      )}
      {kind === "half" && (
        <path
          d="M7 3.4A3.6 3.6 0 0 1 7 10.6Z"
          fill={color}
        />
      )}
      {kind === "threeq" && (
        <path
          d="M7 3.4A3.6 3.6 0 1 1 3.4 7L7 7Z"
          fill={color}
        />
      )}
      {kind === "pause" && (
        <path
          d="M5.6 4.8v4.4M8.4 4.8v4.4"
          stroke={color}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
