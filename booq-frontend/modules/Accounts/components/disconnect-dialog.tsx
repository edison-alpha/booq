"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useDisconnectAccount } from "@/lib/api/hooks";
import type { Account } from "@/lib/api/types";
import { ConfirmDialog } from "@/components/modal/confirm-dialog";

type Props = { account: Account; open: boolean; onOpenChange: (open: boolean) => void };

export function DisconnectDialog({ account, open, onOpenChange }: Props) {
  const router = useRouter();
  const disconnect = useDisconnectAccount();
  const confirm = () =>
    disconnect.mutate(account.id, {
      onSuccess: () => {
        toast.success("Account disconnected.");
        router.push("/accounts");
      },
      onError: (e) => toast.error(e.message),
    });

  return (
    <ConfirmDialog
      danger
      open={open}
      onOpenChange={onOpenChange}
      title={`Disconnect ${account.handle}?`}
      confirmLabel="Disconnect account"
      onConfirm={confirm}
    >
      Scheduled posts on this account will not publish. Published post history is kept.
    </ConfirmDialog>
  );
}
