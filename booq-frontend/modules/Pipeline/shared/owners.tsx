"use client";

import { Avatar } from "@/components/avatar/avatar";

export function Owners({ owners, size = 18 }: { owners: string[]; size?: number }) {
  return (
    <span className="inline-flex -space-x-1.5">
      {owners.map((o) => (
        <span
          key={o}
          className="rounded-full ring-2 ring-s2"
        >
          <Avatar
            name={o}
            size={size}
          />
        </span>
      ))}
    </span>
  );
}
