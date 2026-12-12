"use client";

import { toast } from "sonner";
import type { Member } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { first } from "@/modules/Team/utils/helpers";

export function TwoFactorWarning({ members }: { members: Member[] }) {
  if (!members.length) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-2xl bg-amber/10 px-4 py-3 text-[13px]"
    >
      <Icon
        name="shield"
        size={18}
        className="text-amber"
      />
      <span className="flex-1">
        {members.map(first).join(", ")} hasn&apos;t turned on two-step sign-in.
      </span>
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
    </div>
  );
}
