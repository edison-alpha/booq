"use client";

/** Infinity loop that runs while the agent thinks, and sits still once it is done. */
export function Infinity({ moving }: { moving: boolean }) {
  const d =
    "M12 12C10.2 9.4 8.3 8 6 8a4 4 0 0 0 0 8c2.3 0 4.2-1.4 6-4s3.7-4 6-4a4 4 0 0 1 0 8c-2.3 0-4.2-1.4-6-4z";
  return (
    <span
      className="relative block size-5 shrink-0"
      aria-hidden
    >
      <svg
        viewBox="0 0 24 24"
        className="absolute inset-0 size-5 overflow-visible"
        fill="none"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d={d}
          pathLength={100}
          className="stroke-t2"
          opacity={moving ? 0.35 : 0.6}
        />
        {moving && (
          <path
            d={d}
            pathLength={100}
            className="infm stroke-t1"
          />
        )}
      </svg>
    </span>
  );
}
