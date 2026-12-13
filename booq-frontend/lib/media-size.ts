"use client";

import { useCallback, useSyncExternalStore } from "react";

/** How big a picture, a video or a preview tile is shown. Each is remembered in this browser. */
export type MediaKind = "image" | "video" | "tile";
export type MediaSize = "fit" | "s" | "m" | "l" | "full";

type Choice = { value: MediaSize; label: string; px?: number };

export const MEDIA_SIZES: Record<MediaKind, readonly Choice[]> = {
  image: [
    { value: "fit", label: "Fit screen" },
    { value: "s", label: "Small, 480 px", px: 480 },
    { value: "m", label: "Medium, 800 px", px: 800 },
    { value: "l", label: "Large, 1280 px", px: 1280 },
    { value: "full", label: "Original size" },
  ],
  video: [
    { value: "fit", label: "Fit screen" },
    { value: "s", label: "Small, 480 px", px: 480 },
    { value: "m", label: "Medium, 720 px", px: 720 },
    { value: "l", label: "Large, 1080 px", px: 1080 },
  ],
  tile: [
    { value: "s", label: "S", px: 96 },
    { value: "m", label: "M", px: 160 },
    { value: "l", label: "L", px: 256 },
  ],
};

const DEFAULT: Record<MediaKind, MediaSize> = { image: "fit", video: "fit", tile: "m" };
const key = (k: MediaKind) => `booq.media.${k}`;
const listeners = new Set<() => void>();

function read(kind: MediaKind): MediaSize {
  try {
    const v = localStorage.getItem(key(kind));
    if (MEDIA_SIZES[kind].some((c) => c.value === v)) return v as MediaSize;
  } catch {
    /* storage can be blocked; the default is fine */
  }
  return DEFAULT[kind];
}

export function useMediaSize(kind: MediaKind): [MediaSize, (s: MediaSize) => void] {
  const size = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
    () => read(kind),
    () => DEFAULT[kind],
  );
  const set = useCallback(
    (s: MediaSize) => {
      try {
        localStorage.setItem(key(kind), s);
      } catch {
        /* not remembered, still applied below */
      }
      for (const l of listeners) l();
    },
    [kind],
  );
  return [size, set];
}

/** The width in pixels a size stands for, or undefined when it follows the screen or the file. */
export const pxOf = (kind: MediaKind, size: MediaSize) =>
  MEDIA_SIZES[kind].find((c) => c.value === size)?.px;
