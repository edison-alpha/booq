import { Children, isValidElement, type ReactNode } from "react";

export type Kind = "todo" | "progress" | "review" | "done" | "fail";

export const textOf = (n: ReactNode): string =>
  Children.toArray(n)
    .map((c) =>
      typeof c === "string" || typeof c === "number"
        ? String(c)
        : isValidElement<{ children?: ReactNode }>(c)
          ? textOf(c.props.children)
          : "",
    )
    .join(" ");

export const kindOf = (label: string): Kind => {
  const l = label.toLowerCase();
  if (/fail|expired|error|reject|stopped/.test(l)) return "fail";
  if (/done|publish|complete|connected|live|applied|approved|success/.test(l)) return "done";
  if (/revision|approval|review|ready|scheduled|pending|limited|waiting/.test(l)) return "review";
  if (/script|produc|render|running|connecting|research|generat|progress/.test(l))
    return "progress";
  return "todo";
};

/** ClickUp-style status glyph: dashed ring, half ring, three-quarter ring, tick or cross. */
export function StatusGlyph({ label, size = 12 }: { label: string; size?: number }) {
  const k = kindOf(label);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {k === "todo" && (
        <circle
          cx="8"
          cy="8"
          r="6"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="2.6 2.4"
        />
      )}
      {k === "progress" && (
        <>
          <circle
            cx="8"
            cy="8"
            r="6"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M8 4a4 4 0 0 1 0 8z"
            fill="currentColor"
          />
        </>
      )}
      {k === "review" && (
        <>
          <circle
            cx="8"
            cy="8"
            r="6"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M8 4a4 4 0 1 1-4 4h4z"
            fill="currentColor"
          />
        </>
      )}
      {k === "done" && (
        <>
          <circle
            cx="8"
            cy="8"
            r="7"
            fill="currentColor"
          />
          <path
            d="M5 8.2l2.1 2.1L11 6.3"
            stroke="var(--glyph-ink, #0b0b0b)"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {k === "fail" && (
        <>
          <circle
            cx="8"
            cy="8"
            r="7"
            fill="currentColor"
          />
          <path
            d="M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8"
            stroke="var(--glyph-ink, #0b0b0b)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
