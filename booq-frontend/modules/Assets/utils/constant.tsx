import type { AssetKind } from "@/lib/api/types";
import { C } from "@/lib/pipeline-meta";
import type { IconName } from "@/lib/icons";

export const TABS = ["All", "Video", "3D set", "Audio", "Image", "Brand"] as const;

export const SORTS = ["Newest", "Oldest", "Name", "Largest"] as const;

export const KIND_COLOR: Record<AssetKind, string> = {
  Video: C.blue,
  "3D set": C.violet,
  Audio: C.pink,
  Image: C.amber,
  Brand: C.green,
};

export const KIND_ICON: Record<AssetKind, IconName> = {
  Video: "film",
  "3D set": "box",
  Audio: "music",
  Image: "image",
  Brand: "star",
};

export const FOLDERS: [string, number][] = [
  ["Raw footage", 2],
  ["Reptile room", 3],
  ["Cat corner", 1],
  ["Small pets", 1],
  ["Brand kit", 3],
  ["Sound effects", 0],
];

export const VIEW_OPTIONS = [
  { value: "grid", label: "Grid" },
  { value: "list", label: "List" },
] as const;
