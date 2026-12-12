"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useMoveShort } from "@/lib/api/hooks";
import { STAGES, type Short } from "@/lib/api/types";
import { STAGE_COLOR } from "@/lib/pipeline-meta";
import { IconButton } from "@/components/button/button";
import { DropdownMenu } from "@/components/dropdown/dropdown-menu";

export function RowMenu({ s }: { s: Short }) {
  const router = useRouter();
  const move = useMoveShort();
  const moveTo = (stage: (typeof STAGES)[number]) =>
    move.mutate(
      { id: s.id, stage },
      {
        onSuccess: () => toast.success(`Moved to ${stage}.`),
        onError: (e) => toast.error(e.message),
      },
    );
  return (
    <DropdownMenu
      trigger={
        <IconButton
          icon="more"
          label={`Actions for ${s.title}`}
          tone="plain"
          small
          onPointerDown={(e) => e.stopPropagation()}
        />
      }
      items={[
        { icon: "eye", label: "Open short", onSelect: () => router.push(`/shorts/${s.id}`) },
        {
          icon: "jobs",
          label: "Open job",
          hidden: !s.currentJobId,
          onSelect: () => router.push(`/jobs/${s.currentJobId}`),
        },
        {
          icon: "script",
          label: "Write script",
          onSelect: () => router.push(`/script?short=${s.id}`),
        },
        "separator",
        {
          icon: "layers",
          label: "Move to",
          children: STAGES.filter((st) => st !== s.stage).map((st) => ({
            label: st,
            leading: (
              <i
                className="size-2 rounded-full"
                style={{ background: STAGE_COLOR[st] }}
              />
            ),
            onSelect: () => moveTo(st),
          })),
        },
      ]}
    />
  );
}
