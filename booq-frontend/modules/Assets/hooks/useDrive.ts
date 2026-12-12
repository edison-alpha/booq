import { toast } from "sonner";
import { useIntegrations, useUpdateIntegration } from "@/lib/api/resources";

/** Whether Google Drive is connected, and a switch for it. */
export function useDrive() {
  const integrations = useIntegrations();
  const update = useUpdateIntegration();
  const connected = !!integrations.data?.data.find((i) => i.id === "googledrive")?.enabled;
  return {
    connected,
    toggle: () =>
      update.mutate(
        { id: "googledrive", enabled: !connected },
        {
          onSuccess: () =>
            toast.success(connected ? "Google Drive disconnected." : "Google Drive connected."),
        },
      ),
  };
}
