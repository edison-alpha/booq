import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icon";
import { Button } from "./button";
import { Card, IconTile } from "./primitives";
import type { IconName } from "@/lib/icons";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex w-fit items-center gap-1 text-[13px] text-t2 hover:text-t1">
      <Icon name="chevronLeft" size={16} />
      {children}
    </Link>
  );
}

export function KV({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-[13px]">
      <span className="w-24 shrink-0 text-t3">{label}</span>
      <span className="flex min-w-0 flex-1 items-center gap-1.5">{children}</span>
    </div>
  );
}

export function SectionHead({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-bold">{title}</h3>
        {subtitle && <span className="text-xs text-t3">{subtitle}</span>}
      </div>
      {actions}
    </div>
  );
}

export function NotFound({ what, backHref, backLabel }: { what: string; backHref: string; backLabel: string }) {
  return (
    <>
      <BackLink href={backHref}>{backLabel}</BackLink>
      <Card className="items-center py-10 text-center">
        <IconTile icon="search" size={44} />
        <b className="text-base">{what} not found</b>
        <span className="text-[13px] text-t2">It may have been deleted or moved to another workspace.</span>
        <Link href={backHref}>
          <Button>{`Back to ${backLabel}`}</Button>
        </Link>
      </Card>
    </>
  );
}

export function Kpi({ icon, label, value, delta }: { icon: IconName; label: string; value: string; delta?: string }) {
  return (
    <Card>
      <div className="flex items-center gap-2 text-xs text-t3">
        <Icon name={icon} size={14} />
        {label}
      </div>
      <b className="text-[26px] font-semibold leading-none">{value}</b>
      {delta && <span className="text-xs text-green">{delta}</span>}
    </Card>
  );
}
