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

/** The stored picture itself. Other kinds show their icon, never a made-up cover. */
export const coverOf = (a: Asset): string | null => (a.kind === "Image" && a.url ? a.url : null);

const SORTERS: Record<(typeof SORTS)[number], (a: Asset, b: Asset) => number> = {
  Newest: (a, b) => idNum(b) - idNum(a),
  Oldest: (a, b) => idNum(a) - idNum(b),
  Name: (a, b) => a.name.localeCompare(b.name),
  Largest: (a, b) => sizeMb(b) - sizeMb(a),
};

export const sortAssets = (list: Asset[], sort: (typeof SORTS)[number]) =>
  [...list].sort(SORTERS[sort]);

/** Storage used, split into the groups shown in the storage bar. */
export const storageParts = (assets: Asset[]): [label: string, color: string, mb: number][] => {
  const sum = (kinds: string[]) =>
    assets.filter((a) => kinds.includes(a.kind)).reduce((n, a) => n + sizeMb(a), 0);
  return [
    ["Videos", C.blue, sum(["Video"])],
    ["3D sets", C.violet, sum(["3D set"])],
    ["Audio", C.pink, sum(["Audio"])],
    ["Images", C.amber, sum(["Image"])],
    ["Brand", C.green, sum(["Brand"])],
  ];
};
