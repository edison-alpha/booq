import type { Account } from "@/lib/api/types";
import { AreaTrend } from "@/components/chart/area-trend";
import { Card } from "@/components/card/card";
import { SectionHead } from "@/components/layout/section-head";
import { compact, followerCurve } from "@/modules/Accounts/utils/helpers";

export function FollowersCard({ account }: { account: Account }) {
  return (
    <Card>
      <SectionHead title="Followers, 30 days" />
      <AreaTrend
        data={followerCurve(account)}
        xKey="day"
        yKey="followers"
        formatY={compact}
        label={`${account.handle} followers over the last 30 days`}
      />
    </Card>
  );
}
