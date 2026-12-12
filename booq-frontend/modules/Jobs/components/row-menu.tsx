"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Job } from "@/lib/api/types";
import { IconButton } from "@/components/button/button";
import { DropdownMenu } from "@/components/dropdown/dropdown-menu";
import type { JobRunner } from "@/modules/Jobs/hooks/useJobActions";
import { ACTIVE } from "@/modules/Jobs/utils/constant";

export function RowMenu({ job, onRun }: { job: Job; onRun: JobRunner }) {
  const router = useRouter();
  const copyLink = () => {
    void navigator.clipboard?.writeText(`${location.origin}/jobs/${job.id}`);
    toast.success("Link copied.");
  };
  return (
    <DropdownMenu
      trigger={
        <IconButton
          icon="more"
          label={`More actions for ${job.displayId}`}
          small
        />
      }
      items={[
        { icon: "eye", label: "Open job", onSelect: () => router.push(`/jobs/${job.id}`) },
        {
          icon: "film",
          label: "Open short",
          hidden: !job.shortId,
          onSelect: () => router.push(`/shorts/${job.shortId}`),
        },
        { icon: "link", label: "Copy link", onSelect: copyLink },
        {
          icon: "refresh",
          label: "Retry",
          hidden: job.status !== "failed",
          onSelect: () => onRun(job, "retry"),
        },
        {
          icon: "close",
          label: "Cancel",
          tone: "danger",
          hidden: !ACTIVE.includes(job.status),
          onSelect: () => onRun(job, "cancel"),
        },
      ]}
    />
  );
}
