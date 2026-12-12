"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useRemoveMember } from "@/lib/api/resources";
import type { Member } from "@/lib/api/types";
import { C } from "@/lib/pipeline-meta";
import { Avatar } from "@/components/avatar/avatar";
import { Chip } from "@/components/badge/chip";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { ROLE_COLOR } from "@/modules/Team/utils/constant";
import { ago } from "@/modules/Team/utils/helpers";

const TWO_FACTOR_CHIP = {
  on: { color: C.green, label: "Two-step on" },
  pending: { color: C.blue, label: "Invite pending" },
  off: { color: C.amber, label: "Two-step off" },
} as const;

export function MemberHeader({ m }: { m: Member }) {
  const router = useRouter();
  const remove = useRemoveMember();
  const twoFactor = TWO_FACTOR_CHIP[m.twoFactor];
  const removeMember = () =>
    remove.mutate(m.id, {
      onSuccess: () => {
        toast.success("Removed.");
        router.push("/team");
      },
    });

  return (
    <Card className="flex-row flex-wrap items-center gap-4">
      <Avatar
        name={m.id}
        size={64}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h1 className="text-2xl font-bold">{m.name}</h1>
        <span className="text-[13px] text-t3">
          {m.email} · {ago(m.lastActive)}
        </span>
        <div className="flex gap-1.5">
          <Chip color={ROLE_COLOR[m.role]}>{m.role}</Chip>
          <Chip color={twoFactor.color}>{twoFactor.label}</Chip>
        </div>
      </div>
      {m.role !== "Owner" && (
        <>
          {m.twoFactor === "pending" && (
            <Button
              size="sm"
              icon="send"
              onClick={() =>
                void navigator.clipboard
                  .writeText(`${window.location.origin}/signin`)
                  .then(() => toast.success("Sign-in link copied. Send it to them."))
              }
            >
              Copy sign-in link
            </Button>
          )}
          <Button
            size="sm"
            icon="trash"
            className="text-red"
            onClick={removeMember}
          >
            Remove
          </Button>
        </>
      )}
    </Card>
  );
}
