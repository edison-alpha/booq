import Link from "next/link";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { IconTile } from "@/components/card/icon-tile";
import { BackLink } from "@/components/layout/back-link";

export function NotFound({
  what,
  backHref,
  backLabel,
}: {
  what: string;
  backHref: string;
  backLabel: string;
}) {
  return (
    <>
      <BackLink href={backHref}>{backLabel}</BackLink>
      <Card className="items-center py-10 text-center">
        <IconTile
          icon="search"
          size={44}
        />
        <b className="text-base">{what} not found</b>
        <span className="text-[13px] text-t2">
          It may have been deleted or moved to another workspace.
        </span>
        <Link href={backHref}>
          <Button>{`Back to ${backLabel}`}</Button>
        </Link>
      </Card>
    </>
  );
}
