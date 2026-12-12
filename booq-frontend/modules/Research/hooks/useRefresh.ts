import { toast } from "sonner";
import { useRefreshChannel } from "@/lib/api/resources";

/** Re-run the analysis for a channel and report the result. */
export function useRefresh() {
  const refresh = useRefreshChannel();
  return {
    pending: refresh.isPending,
    run: (id: string) =>
      refresh.mutate(id, {
        onSuccess: () => toast.success("Research refreshed."),
        onError: (e) => toast.error(e.message),
      }),
  };
}
