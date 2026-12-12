import { RANGES } from "@/modules/Jobs/utils/constant";

export type Tone = "gray" | "blue" | "amber" | "red" | "green";

export type RangeKey = keyof typeof RANGES;
