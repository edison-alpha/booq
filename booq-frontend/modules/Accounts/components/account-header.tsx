"use client";

import type { Account } from "@/lib/api/types";
import { relative } from "@/lib/job-meta";
import { Button } from "@/components/button/button";
import { PageHead } from "@/components/layout/page-head";
import { useReconnect } from "@/modules/Accounts/hooks/useAccountActions";

export function AccountHeader({
  account,
  onDisconnect,
}: {
  account: Account;
  onDisconnect: () => void;
}) {
  const reconnect = useReconnect();
  return (
    <PageHead
      title={account.handle}
      subtitle={`${account.platform} · sinkron ${relative(account.lastSync)}`}
      actions={
        <>
          {account.status === "Expired" && (
            <Button
              variant="primary"
              icon="refresh"
              onClick={() => reconnect(account.id, "Reconnected.")}
            >
              Sign in again
            </Button>
          )}
          <Button
            variant="danger"
            icon="trash"
            onClick={onDisconnect}
          >
            Disconnect
          </Button>
        </>
      }
    />
  );
}
