import { toast } from "sonner";
import { useJobAction } from "@/lib/api/hooks";
import type { Job } from "@/lib/api/types";

export type JobRunner = (job: Job, action: "retry" | "cancel") => void;

/** Retry or cancel a job and report the result as a toast. */
export function useJobActions(): JobRunner {
  const mutation = useJobAction();
  return (job, action) =>
    mutation.mutate(
      { id: job.id, action },
      {
        onSuccess: () =>
          toast.success(
            action === "retry" ? `${job.displayId} queued again.` : `${job.displayId} canceled.`,
          ),
        onError: (e) => toast.error(e.message),
      },
    );
}
