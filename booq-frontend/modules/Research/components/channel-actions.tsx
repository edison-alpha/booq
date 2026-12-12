"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useDeleteChannel } from "@/lib/api/resources";
import type { ChannelReport } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { useRefresh } from "@/modules/Research/hooks/useRefresh";

export function ChannelActions({ channel }: { channel: ChannelReport }) {
  const router = useRouter();
  const refresh = useRefresh();
  const remove = useDeleteChannel();
  const removeChannel = () =>
    remove.mutate(channel.id, {
      onSuccess: () => {
        toast.success("Channel dihapus.");
        router.push("/research");
      },
    });

  return (
    <>
      <Button
        icon="refresh"
        disabled={channel.status === "Private" || refresh.pending}
        onClick={() => refresh.run(channel.id)}
      >
        Refresh research
      </Button>
      <Button
        variant="danger"
        icon="trash"
        onClick={removeChannel}
      >
        Delete
      </Button>
    </>
  );
}
