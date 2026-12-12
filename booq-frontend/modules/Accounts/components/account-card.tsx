"use client";

import Link from "next/link";
import { type Account } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Card } from "@/components/card/card";
import { StatusPill } from "@/components/status-badge/status-pill";
import { relative } from "@/lib/job-meta";
import { STATUS } from "@/modules/Accounts/utils/constant";
import { Metric } from "@/modules/Accounts/components/metric";
import { compact } from "@/modules/Accounts/utils/helpers";

export function AccountCard({
  account: a,
  onReconnect,
}: {
  account: Account;
  onReconnect: () => void;
}) {
  const s = STATUS[a.status];
  return (
    <Card className="gap-3">
      <div className="flex items-center gap-3">
        <PlatformLogos
          platforms={[a.platform]}
          size={32}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <Link
            href={`/accounts/${a.id}`}
            className="truncate rounded font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue2"
          >
            {a.handle}
          </Link>
          <span className="text-xs text-t3">{a.platform}</span>
        </div>
        <StatusPill tone={s.tone}>{s.label}</StatusPill>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Metric
          label="Followers"
          value={compact(a.followers)}
          sub={a.followersDelta}
        />
        <Metric
          label="Views 30h"
          value={compact(a.views30d)}
        />
        <Metric
          label="Engagement"
          value={`${a.engagement}%`}
        />
      </div>
      <div className="flex items-center gap-2">
        <span className="flex-1 text-xs text-t3">Sinkron {relative(a.lastSync)}</span>
        {a.status === "Expired" && (
          <Button
            size="sm"
            variant="primary"
            icon="refresh"
            onClick={onReconnect}
          >
            Sign in again
          </Button>
        )}
        <Link href={`/accounts/${a.id}`}>
          <Button size="sm">Detail</Button>
        </Link>
      </div>
    </Card>
  );
}
