"use client";

import { useState } from "react";
import { useAccounts } from "@/lib/api/hooks";
import { Button } from "@/components/button/button";
import { LinkResult } from "@/components/google/link-result";
import { PageHead } from "@/components/layout/page-head";
import { AsyncGrid } from "@/components/loading/async-grid";
import { AccountCard } from "@/modules/Accounts/components/account-card";
import { ConnectDialog } from "@/modules/Accounts/components/connect-dialog";
import { useReconnect } from "@/modules/Accounts/hooks/useAccountActions";

export function AccountsView() {
  const query = useAccounts();
  const reconnect = useReconnect();
  const [connecting, setConnecting] = useState(false);

  return (
    <>
      <LinkResult what="YouTube" />
      <PageHead
        title="Accounts"
        subtitle="Social accounts used for posting. An expired sign-in holds every scheduled post on that account."
        actions={
          <Button
            variant="primary"
            icon="plus"
            onClick={() => setConnecting(true)}
          >
            Connect account
          </Button>
        }
      />
      <AsyncGrid
        query={query}
        skeletonClass="h-40"
        empty={{
          icon: "link",
          title: "No accounts connected",
          hint: "Connect at least one account so shorts can be scheduled.",
          action: (
            <Button
              variant="primary"
              onClick={() => setConnecting(true)}
            >
              Connect account
            </Button>
          ),
        }}
      >
        {(accounts) =>
          accounts.map((a) => (
            <AccountCard
              key={a.id}
              account={a}
              onReconnect={() => reconnect(a.id, `${a.platform} terhubung lagi.`)}
            />
          ))
        }
      </AsyncGrid>
      <ConnectDialog
        open={connecting}
        onClose={() => setConnecting(false)}
      />
    </>
  );
}
