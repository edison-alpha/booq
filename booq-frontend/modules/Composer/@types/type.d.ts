import { useAccounts, useShorts } from "@/lib/api/hooks";
import { Platform } from "@/lib/api/types";

export type When = "now" | "schedule" | "queue";

export type Captions = Partial<Record<Platform | "all", string>>;

export type ShortLite = NonNullable<ReturnType<typeof useShorts>["data"]>["data"][number];

export type AccountLite = NonNullable<ReturnType<typeof useAccounts>["data"]>["data"][number];
