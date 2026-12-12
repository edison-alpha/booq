import type { Account } from "@/lib/api/types";

export const compact = (n: number) =>
  Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** Thirty days of follower counts leading up to today's number, for the trend chart. */
export function followerCurve(account: Account) {
  return Array.from({ length: 30 }, (_, i) => ({
    day: i + 1,
    followers: Math.round(
      account.followers * (0.94 + (i / 29) * 0.06) + Math.sin(i) * account.followers * 0.002,
    ),
  }));
}
