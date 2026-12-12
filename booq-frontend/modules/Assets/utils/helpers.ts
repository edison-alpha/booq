import type { Asset } from "@/lib/api/types";
import { C } from "@/lib/pipeline-meta";
import type { SORTS } from "@/modules/Assets/utils/constant";

export const tabLabel = (t: string) =>
  t === "3D set"
    ? "3D sets"
    : t === "Brand"
      ? "Brand kit"
      : t === "All" || t === "Audio"
        ? t
        : `${t}s`;

export const idNum = (a: Asset) => Number(a.id.replace(/\D/g, "")) || 0;

export const sizeMb = (a: Asset) => {
  const m = /([\d.]+)\s*(GB|MB|KB)/.exec(a.size);
  return m ? Number(m[1]) * (m[2] === "GB" ? 1024 : m[2] === "KB" ? 1 / 1024 : 1) : 0;
};

export const coverOf = (a: Asset) =>
  a.kind === "Video" || a.kind === "Image" || a.kind === "3D set"
    ? `/media/frame${idNum(a) % 10}.jpg`
    : null;

const SORTERS: Record<(typeof SORTS)[number], (a: Asset, b: Asset) => number> = {
  Newest: (a, b) => idNum(b) - idNum(a),
  Oldest: (a, b) => idNum(a) - idNum(b),
  Name: (a, b) => a.name.localeCompare(b.name),
  Largest: (a, b) => sizeMb(b) - sizeMb(a),
};

export const sortAssets = (list: Asset[], sort: (typeof SORTS)[number]) =>
  [...list].sort(SORTERS[sort]);

/** Storage used, split into the groups shown in the storage bar. */
export const storageParts = (usedGb: number): [label: string, color: string, gb: number][] => [
  ["Videos", C.blue, usedGb * 0.56],
  ["3D sets", C.violet, usedGb * 0.25],
  ["Audio", C.pink, usedGb * 0.12],
  ["Images", C.amber, usedGb * 0.07],
];
