import { type Range } from "@/lib/api/types";

export const TABS = ["overview", "content", "audience", "accounts"] as const;

export const TAB_LABEL = {
  overview: "Overview",
  content: "Content",
  audience: "Audience",
  accounts: "Accounts",
} as const;

export const RANGE_LABEL: Record<Range, string> = {
  "7d": "7 days",
  "30d": "30 days",
  "90d": "90 days",
  year: "This year",
};

export const TOOLTIP = {
  contentStyle: { background: "var(--s3)", border: 0, borderRadius: 12 },
  labelStyle: { color: "var(--t2)" },
};

export const GRID = "rgb(128 128 128 / 0.15)";

export const COLORS = ["#0052FF", "#EC4899", "#F59E0B", "#10B981", "#8B5CF6", "#06B6D4"];
