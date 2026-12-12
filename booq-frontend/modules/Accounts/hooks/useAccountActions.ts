import { toast } from "sonner";
import { useReconnectAccount } from "@/lib/api/hooks";

/** Reconnect an expired account and report the result. */
export function useReconnect() {
  const reconnect = useReconnectAccount();
  return (id: string, message: string) =>
    reconnect.mutate(id, {
      onSuccess: () => toast.success(message),
      onError: (e) => toast.error(e.message),
    });
}
