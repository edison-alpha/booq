"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Me } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { useUi } from "@/lib/stores/ui-store";
import { IconButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { Logo } from "@/components/icon/logo";
import { SidebarFooter } from "@/modules/Shell/components/sidebar-footer";
import { SidebarNav } from "@/modules/Shell/components/sidebar-nav";
import { WorkspaceMenu } from "@/modules/Shell/components/workspace-menu";
import { HOME_LINKS } from "@/modules/Shell/utils/constant";

function Brand() {
  const { collapsed, toggleCollapsed } = useUi();
  return (
    <div
      className={cn(
        "flex shrink-0 items-center gap-2.5 px-1.5 pb-2.5 text-[17px] font-bold",
        collapsed && "lg:flex-col lg:px-0",
      )}
    >
      <Logo
        name="booq"
        size={28}
      />
      <span className={cn(collapsed && "lg:hidden")}>
        boo<b className="text-blue2">q</b>
      </span>
      <span className={cn("flex-1", collapsed && "lg:hidden")} />
      <IconButton
        icon="sidebar"
        tone="plain"
        small
        label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        onClick={toggleCollapsed}
        className="max-lg:hidden"
      />
    </div>
  );
}

function HomeSwitch() {
  const path = usePathname();
  const collapsed = useUi((u) => u.collapsed);
  return (
    <div
      className={cn(
        "grid shrink-0 grid-cols-2 gap-1 rounded-full bg-s1 p-1",
        collapsed && "lg:flex lg:flex-col lg:gap-1 lg:bg-transparent lg:p-0",
      )}
    >
      {HOME_LINKS.map((l) => {
        const on = l.href === "/" ? path === "/" : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "page" : undefined}
            title={l.label}
            aria-label={l.label}
            className={cn(
              "flex h-8 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold",
              collapsed && "lg:size-10 lg:rounded-[14px]",
              on ? "bg-s3 text-t1" : "text-t2 hover:text-t1",
            )}
          >
            <Icon
              name={l.icon}
              size={collapsed ? 18 : 16}
            />
            <span className={cn(collapsed && "lg:hidden")}>{l.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

export function Sidebar({ user, onSignOut }: { user: Me; onSignOut: () => void }) {
  const { collapsed, mobileNav } = useUi();
  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-60 flex flex-col gap-1 overflow-y-auto overflow-x-hidden border-r border-line bg-sbbg p-3 pt-4 transition-[width,transform] duration-200",
        collapsed ? "w-[68px] lg:items-center lg:px-0" : "w-[264px]",
        "max-lg:w-[280px]",
        mobileNav ? "max-lg:translate-x-0" : "max-lg:-translate-x-full",
      )}
    >
      <Brand />
      <HomeSwitch />
      <WorkspaceMenu />
      <SidebarNav />
      <SidebarFooter
        user={user}
        onSignOut={onSignOut}
      />
    </aside>
  );
}
