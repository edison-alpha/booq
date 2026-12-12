"use client";

import { useRouter } from "next/navigation";
import type { Short } from "@/lib/api/types";
import { Avatar } from "@/components/avatar/avatar";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { EmptyState } from "@/components/empty/empty-state";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Cover } from "@/modules/Pipeline/components/cover";
import { dueText } from "@/modules/Pipeline/utils/helpers";

function ApprovalCard({ short }: { short: Short }) {
  const router = useRouter();
  return (
    <Card>
      <Cover
        s={short}
        height={180}
      />
      <b className="text-[13px]">{short.title}</b>
      <div className="flex items-center gap-2 text-xs text-t3">
        <Avatar
          name={short.owners[0] ?? "AR"}
          size={20}
        />
        {short.notes}
      </div>
      <div className="flex items-center">
        <PlatformLogos platforms={short.platforms} />
        <span className="flex-1" />
        <span className="text-xs text-t3">{dueText(short)}</span>
      </div>
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="primary"
          icon="check"
          onClick={() => router.push(`/composer?short=${short.id}`)}
        >
          Approve
        </Button>
        <Button
          size="sm"
          icon="script"
          onClick={() => router.push(`/shorts/${short.id}`)}
        >
          Ask for changes
        </Button>
      </div>
    </Card>
  );
}

export function ApprovalsGrid({ shorts }: { shorts: Short[] }) {
  if (!shorts.length) {
    return (
      <Card>
        <EmptyState
          icon="check"
          title="No approvals waiting"
          hint="Shorts that are ready to post show up here."
        />
      </Card>
    );
  }
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {shorts.map((s) => (
        <ApprovalCard
          key={s.id}
          short={s}
        />
      ))}
    </div>
  );
}
