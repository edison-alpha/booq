import type { Account } from "@/lib/api/types";
import { Card } from "@/components/card/card";
import { compact } from "@/modules/Accounts/utils/helpers";

export function AccountStats({ account }: { account: Account }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Card>
        <span className="text-xs text-t3">Pengikut</span>
        <b className="text-2xl">{compact(account.followers)}</b>
        <span className="text-xs text-green">{account.followersDelta} this week</span>
      </Card>
      <Card>
        <span className="text-xs text-t3">Views, 30 days</span>
        <b className="text-2xl">{compact(account.views30d)}</b>
      </Card>
      <Card>
        <span className="text-xs text-t3">Engagement</span>
        <b className="text-2xl">{account.engagement}%</b>
      </Card>
    </div>
  );
}
