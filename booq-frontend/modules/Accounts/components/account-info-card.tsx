import type { Account } from "@/lib/api/types";
import { relative } from "@/lib/job-meta";
import { Card } from "@/components/card/card";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { KV } from "@/components/layout/kv";
import { SectionHead } from "@/components/layout/section-head";
import { STATUS } from "@/modules/Accounts/utils/constant";

export function AccountInfoCard({ account }: { account: Account }) {
  return (
    <Card>
      <SectionHead title="Detail" />
      <KV label="Platform">
        <PlatformLogos platforms={[account.platform]} /> {account.platform}
      </KV>
      <KV label="Status">{STATUS[account.status].label}</KV>
      <KV label="Access">Post, read insights, reply to comments</KV>
      <KV label="Last sync">{relative(account.lastSync)}</KV>
    </Card>
  );
}
