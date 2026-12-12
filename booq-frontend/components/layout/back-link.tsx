import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icon/icon";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex w-fit items-center gap-1 text-[13px] text-t2 hover:text-t1"
    >
      <Icon
        name="chevronLeft"
        size={16}
      />
      {children}
    </Link>
  );
}
