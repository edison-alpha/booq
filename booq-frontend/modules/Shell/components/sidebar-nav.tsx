"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { useUi } from "@/lib/stores/ui-store";
import { Icon } from "@/components/icon/icon";
import { useNavCounts } from "@/modules/Shell/hooks/useNavCounts";
import { NAV, nav, navCol } from "@/modules/Shell/utils/constant";

function Badge({ count, hot, collapsed }: { count: number; hot: boolean; collapsed: boolean }) {
  return (
    <span
      className={cn(
        "relative rounded-full px-2 text-xs",
        hot ? "bg-blue text-white" : "bg-s2 text-t2",
        collapsed &&
          "lg:absolute lg:-right-2 lg:-top-1 lg:h-[17px] lg:min-w-[17px] lg:px-1 lg:text-[10px] lg:leading-[17px]",
      )}
    >
      {count}
    </span>
  );
}

export function SidebarNav() {
  const path = usePathname();
  const counts = useNavCounts();
  const { collapsed, modal, openModal } = useUi();
  return (
    <nav
      aria-label="Main"
      className={cn("flex flex-col gap-0.5", collapsed && "lg:items-center")}
    >
      {NAV.map((g) => (
        <div
          key={g.group}
          className="flex flex-col gap-0.5"
        >
          <div
            className={cn(
              "px-2.5 pb-1 pt-3 text-xs text-t3",
              collapsed && "lg:mx-auto lg:my-2.5 lg:h-px lg:w-8 lg:bg-line lg:p-0 lg:text-[0px]",
            )}
          >
            {g.group}
          </div>
          {g.items.map((n) => {
            const count = n.badge ? counts[n.badge] : null;
            const badge = count !== null && (
              <Badge
                count={count}
                hot={n.badge === "jobs" && count > 0}
                collapsed={collapsed}
              />
            );
            if (n.modal) {
              return (
                <button
                  key={n.href}
                  type="button"
                  title={n.label}
                  aria-haspopup="dialog"
                  onClick={() => openModal(n.modal!)}
                  className={cn(nav, modal === n.modal && "bg-s2 text-t1", collapsed && navCol)}
                >
                  <Icon
                    name={n.icon}
                    size={18}
                    className="relative"
                  />
                  <span
                    className={cn("relative flex-1 truncate text-left", collapsed && "lg:hidden")}
                  >
                    {n.label}
                  </span>
                  {badge}
                </button>
              );
            }
            const on =
              path === n.href ||
              path.startsWith(n.href + "/") ||
              (n.href === "/pipeline" && path.startsWith("/shorts"));
            return (
              <Link
                key={n.href}
                href={n.href}
                title={n.label}
                aria-current={on ? "page" : undefined}
                className={cn(nav, on && "text-t1", collapsed && navCol)}
              >
                {on && (
                  <motion.span
                    layoutId="nav-on"
                    className="absolute inset-0 rounded-xl bg-s2"
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  />
                )}
                <Icon
                  name={n.icon}
                  size={18}
                  className="relative"
                />
                <span className={cn("relative flex-1 truncate", collapsed && "lg:hidden")}>
                  {n.label}
                </span>
                {badge}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
