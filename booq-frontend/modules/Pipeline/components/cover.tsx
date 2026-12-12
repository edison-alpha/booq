"use client";

import { type Short } from "@/lib/api/types";
import { Icon } from "@/components/icon/icon";

export function Cover({
  s,
  height = 110,
  play,
  duration,
}: {
  s: Short;
  height?: number | string;
  play?: boolean;
  duration?: string | null;
}) {
  return (
    <div
      className="relative w-full shrink-0 overflow-hidden rounded-[10px] bg-s3"
      style={{ height }}
    >
      {s.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/media/${s.cover}.jpg`}
          alt=""
          className="size-full object-cover"
        />
      )}
      {play && (
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid size-9 place-items-center rounded-full bg-black/45 backdrop-blur">
            <Icon
              name="play"
              size={16}
              className="text-white"
            />
          </span>
        </span>
      )}
      {duration && (
        <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[11px] text-white">
          {duration}
        </span>
      )}
    </div>
  );
}
