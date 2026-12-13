"use client";

import { EntityTile } from "@/components/icon/entity-icon";

/** The workspace's own icon and colour, or the first letter of its name until one is chosen. */
export function WorkspaceTile({
  name,
  icon = "",
  color = "#2563eb",
  size = 28,
}: {
  name: string;
  icon?: string;
  color?: string;
  size?: number;
}) {
  return (
    <EntityTile
      name={name.trim() || "?"}
      icon={icon}
      color={color}
      size={size}
      rounded={size >= 28 ? "rounded-lg" : "rounded-md"}
    />
  );
}
