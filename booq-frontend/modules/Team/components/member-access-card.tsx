"use client";

import { format } from "date-fns";
import { toast } from "sonner";
import { useUpdateMember } from "@/lib/api/resources";
import { ROLES, type Member } from "@/lib/api/types";
import { Card } from "@/components/card/card";
import { Field } from "@/components/label/field";
import { Select } from "@/components/select/select";

export function MemberAccessCard({ m }: { m: Member }) {
  const update = useUpdateMember();
  return (
    <Card>
      <h2 className="text-[15px] font-bold">Access</h2>
      {m.role === "Owner" ? (
        <span className="text-[13px] text-t2">Owners have full access.</span>
      ) : (
        <Field
          label="Role"
          htmlFor="m-role"
        >
          <Select
            id="m-role"
            variant="field"
            label="Role"
            value={m.role}
            options={ROLES.filter((r) => r !== "Owner")}
            onChange={(role) =>
              update.mutate({ id: m.id, role }, { onSuccess: () => toast.success("Role updated.") })
            }
          />
        </Field>
      )}
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-t3">Workspaces</span>
        <span className="text-[13px]">{m.workspaces.join(", ")}</span>
      </div>
      <span className="text-xs text-t3">
        Joined {format(new Date(m.lastActive), "MMM d, yyyy")}
      </span>
    </Card>
  );
}
