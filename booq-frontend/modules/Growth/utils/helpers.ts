import type { GrowthChange, GrowthMetric, GrowthRange } from "@/lib/api/types";

export const RANGE_OPTIONS: { value: GrowthRange; label: string }[] = [
  { value: "1h", label: "Last hour" },
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
];

export const METRIC_LABEL: Record<GrowthMetric, string> = {
  followers: "Followers",
  following: "Following",
  posts: "Posts",
  views: "Views",
  likes: "Likes",
  comments: "Comments",
  shares: "Shares",
};

/** The numbers worth a card on top, in this order. */
export const HEADLINE: GrowthMetric[] = [
  "followers",
  "views",
  "likes",
  "comments",
  "shares",
  "posts",
];

export const signed = (n: number) =>
  `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Math.round(n)).toLocaleString("en-US")}`;

export const compact = (n: number) =>
  Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** "+60 (+6%), about +720 a day" */
export function changeText(c: GrowthChange) {
  const pct =
    c.pct === null ? "" : ` (${c.pct > 0 ? "+" : c.pct < 0 ? "−" : ""}${Math.abs(c.pct)}%)`;
  return `${signed(c.delta)}${pct}, about ${signed(c.perDay)} a day`;
}

export const tone = (delta: number | null | undefined) =>
  !delta ? "text-t3" : delta > 0 ? "text-green" : "text-red";
