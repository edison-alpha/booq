"use client";

/** A letter tile from the workspace name, since workspaces have no picture of their own. */
export function WorkspaceTile({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center bg-blue font-bold text-white"
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size / 4),
        fontSize: Math.round(size * 0.45),
      }}
    >
      {name.trim().slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}
