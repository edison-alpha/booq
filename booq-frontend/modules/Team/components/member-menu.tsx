"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useRemoveMember } from "@/lib/api/resources";
import type { Member } from "@/lib/api/types";
import { IconButton } from "@/components/button/button";
import { DropdownMenu } from "@/components/dropdown/dropdown-menu";
import { first } from "@/modules/Team/utils/helpers";

export function MemberMenu({ m }: { m: Member }) {
  const router = useRouter();
  const remove = useRemoveMember();
  return (
    <DropdownMenu
      trigger={
        <IconButton
          icon="more"
          label={`Actions for ${m.name}`}
          tone="plain"
          small
          onClick={(e) => e.stopPropagation()}
        />
      }
      items={[
        { icon: "eye", label: "View profile", onSelect: () => router.push(`/team/${m.id}`) },
        {
          icon: "send",
          label: "Resend invite",
          hidden: m.twoFactor !== "pending",
          onSelect: () => toast.success(`Invite sent again to ${m.email}. No email in mock mode.`),
        },
        {
          icon: "trash",
          label: "Remove",
          tone: "danger",
          hidden: m.role === "Owner",
          onSelect: () =>
            remove.mutate(m.id, {
              onSuccess: () => toast.success(`${first(m)} removed.`),
              onError: (e) => toast.error(e.message),
            }),
        },
      ]}
    />
  );
}
