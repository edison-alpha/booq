"use client";

import { toast } from "sonner";
import { useUpdateMember } from "@/lib/api/resources";
import { ROLES, type Member } from "@/lib/api/types";
import { Chip } from "@/components/badge/chip";
import { DropdownMenu } from "@/components/dropdown/dropdown-menu";
import { Icon } from "@/components/icon/icon";
import { StatusTag } from "@/components/status-badge/status-tag";
import { ROLE_COLOR } from "@/modules/Team/utils/constant";
import { first } from "@/modules/Team/utils/helpers";

export function RoleSelect({ m }: { m: Member }) {
  const update = useUpdateMember();
  if (m.role === "Owner") return <Chip color={ROLE_COLOR.Owner}>Owner</Chip>;

  const setRole = (role: (typeof ROLES)[number]) =>
    update.mutate(
      { id: m.id, role },
      {
        onSuccess: () => toast.success(`${first(m)} is now ${role}.`),
        onError: (e) => toast.error(e.message),
      },
    );

  return (
    <DropdownMenu
      align="start"
      trigger={
        <button
          type="button"
          aria-label={`Role of ${m.name}`}
          onClick={(e) => e.stopPropagation()}
          className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue2"
        >
          <StatusTag color={ROLE_COLOR[m.role]}>
            {m.role}
            <Icon
              name="chevronDown"
              size={11}
              className="opacity-70"
            />
          </StatusTag>
        </button>
      }
      items={ROLES.filter((r) => r !== "Owner").map((r) => ({
        label: r,
        leading: (
          <i
            className="size-2 rounded-full"
            style={{ background: ROLE_COLOR[r] }}
          />
        ),
        onSelect: () => setRole(r),
      }))}
    />
  );
}
