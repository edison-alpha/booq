"use client";

import Link from "next/link";
import { parseAsString, useQueryState } from "nuqs";
import { useAccounts, useShorts } from "@/lib/api/hooks";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { PageHead } from "@/components/layout/page-head";
import { Skeleton } from "@/components/loading/skeleton";
import { ErrorState } from "@/components/empty/error-state";
import { ComposerForm } from "@/modules/Composer/components/composer-form";

export function Composer() {
  const [shortParam, setShortParam] = useQueryState("short", parseAsString);
  const shorts = useShorts();
  const accounts = useAccounts();

  if (shorts.isPending || accounts.isPending) return <Skeleton className="h-96" />;
  if (shorts.isError)
    return (
      <ErrorState
        message={shorts.error.message}
        onRetry={() => shorts.refetch()}
      />
    );
  if (accounts.isError)
    return (
      <ErrorState
        message={accounts.error.message}
        onRetry={() => accounts.refetch()}
      />
    );

  const candidates = shorts.data.data.filter((s) =>
    ["Scripting", "Producing", "Ready to post", "Scheduled"].includes(s.stage),
  );
  const short =
    candidates.find((s) => s.id === shortParam) ??
    candidates.find((s) => s.stage === "Ready to post") ??
    candidates[0];

  if (!short)
    return (
      <>
        <PageHead
          title="Composer"
          subtitle="Set captions, accounts and schedule before the short goes live."
        />
        <Card className="items-center py-10 text-center">
          <b>No shorts ready to post</b>
          <span className="text-[13px] text-t2">
            Finish production in Pipeline, then come back here.
          </span>
          <Link href="/pipeline">
            <Button>Open Pipeline</Button>
          </Link>
        </Card>
      </>
    );

  return (
    <ComposerForm
      key={short.id}
      short={short}
      candidates={candidates}
      accounts={accounts.data.data}
      onPickShort={(id) => void setShortParam(id)}
    />
  );
}
