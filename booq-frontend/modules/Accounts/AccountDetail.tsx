"use client";

import { useState } from "react";
import { useAccount } from "@/lib/api/hooks";
import { ApiError } from "@/lib/api/error";
import { Chip } from "@/components/badge/chip";
import { ErrorState } from "@/components/empty/error-state";
import { BackLink } from "@/components/layout/back-link";
import { Skeleton } from "@/components/loading/skeleton";
import { NotFound } from "@/components/not-found/not-found";
import { StatusPill } from "@/components/status-badge/status-pill";
import { AccountHeader } from "@/modules/Accounts/components/account-header";
import { AccountInfoCard } from "@/modules/Accounts/components/account-info-card";
import { AccountPostsCard } from "@/modules/Accounts/components/account-posts-card";
import { AccountStats } from "@/modules/Accounts/components/account-stats";
import { DisconnectDialog } from "@/modules/Accounts/components/disconnect-dialog";
import { FollowersCard } from "@/modules/Accounts/components/followers-card";
import { STATUS } from "@/modules/Accounts/utils/constant";

export function AccountDetailView({ id }: { id: string }) {
  const query = useAccount(id);
  const [confirming, setConfirming] = useState(false);

  if (query.isPending) return <Skeleton className="h-96" />;
  if (query.error instanceof ApiError && query.error.status === 404) {
    return (
      <NotFound
        what="Akun"
        backHref="/accounts"
        backLabel="Accounts"
      />
    );
  }
  if (query.isError) {
    return (
      <ErrorState
        message={query.error.message}
        onRetry={() => query.refetch()}
      />
    );
  }

  const account = query.data;
  const status = STATUS[account.status];

  return (
    <>
      <BackLink href="/accounts">Accounts</BackLink>
      <div className="flex flex-wrap items-center gap-2">
        <Chip>{account.id}</Chip>
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
      </div>
      <AccountHeader
        account={account}
        onDisconnect={() => setConfirming(true)}
      />
      <AccountStats account={account} />
      <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-4">
          <FollowersCard account={account} />
          <AccountPostsCard platform={account.platform} />
        </div>
        <AccountInfoCard account={account} />
      </div>
      <DisconnectDialog
        account={account}
        open={confirming}
        onOpenChange={setConfirming}
      />
    </>
  );
}
