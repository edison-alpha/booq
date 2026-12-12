"use client";

import type { Asset } from "@/lib/api/types";
import { C } from "@/lib/pipeline-meta";
import { Icon } from "@/components/icon/icon";
import { Logo } from "@/components/icon/logo";
import { coverOf } from "@/modules/Assets/utils/helpers";
import { Wave } from "@/modules/Assets/components/wave";
import { KIND_COLOR, KIND_ICON } from "@/modules/Assets/utils/constant";

export function Thumb({ a, tall }: { a: Asset; tall?: number }) {
  const cover = coverOf(a);
  return (
    <div
      className="relative grid w-full place-items-center overflow-hidden rounded-xl bg-s3"
      style={{ height: tall ?? 150 }}
    >
      {cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cover}
          alt=""
          loading="lazy"
          className="size-full object-cover"
        />
      ) : a.kind === "Video" && a.url ? (
        <video
          src={`${a.url}#t=0.5`}
          preload="metadata"
          muted
          playsInline
          className="size-full object-cover"
        />
      ) : a.kind === "Audio" ? (
        <div className="flex w-full flex-col items-center gap-3.5 px-6">
          <Wave
            n={40}
            color={C.pink}
            seed={a.id.length + 3}
            h={44}
          />
          {a.duration && <span className="font-mono text-xs text-t3">{a.duration}</span>}
        </div>
      ) : a.kind === "Brand" ? (
        <div className="flex flex-col items-center gap-3.5">
          <Logo
            name="booq"
            size={48}
          />
          <span className="text-[13px] text-t3">{a.meta || "Brand file"}</span>
        </div>
      ) : (
        <div
          className="flex flex-col items-center gap-2.5"
          style={{ color: KIND_COLOR[a.kind] }}
        >
          <Icon
            name={KIND_ICON[a.kind]}
            size={32}
          />
          <span className="text-[13px] text-t3">{a.kind}</span>
        </div>
      )}
      {a.kind === "Video" && a.url && (
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid size-[22px] place-items-center rounded-full bg-black/50">
            <Icon
              name="play"
              size={11}
              className="text-white"
            />
          </span>
        </span>
      )}
      {(cover || a.url) && a.duration && (
        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/60 px-1.5 font-mono text-[11px] text-white">
          {a.duration}
        </span>
      )}
    </div>
  );
}
