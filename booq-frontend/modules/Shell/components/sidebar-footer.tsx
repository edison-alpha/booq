"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Me } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { useUi } from "@/lib/stores/ui-store";
import { DropdownMenu } from "@/components/dropdown/dropdown-menu";
import { Icon } from "@/components/icon/icon";
import { Toggle } from "@/components/toggle/toggle";
import { Avatar } from "@/components/avatar/avatar";
import { nav, navCol } from "@/modules/Shell/utils/constant";

const HELP = [
  { label: "Docs", icon: "doc", message: "Docs open in a new tab in the real app." },
  { label: "Get help", icon: "help", message: "Help chat is not part of this build." },
] as const;

function ThemeRow() {
  const { theme, setTheme, collapsed } = useUi();
  return (
    <div
      className={cn(
        "flex min-h-[38px] items-center gap-3 px-2.5 text-t2",
        collapsed && "lg:size-10 lg:justify-center lg:p-0",
      )}
    >
      <button
        type="button"
        aria-label="Toggle theme"
        title="Toggle theme"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        className="outline-none focus-visible:ring-2 focus-visible:ring-blue2"
      >
        <Icon
          name={theme === "dark" ? "moon" : "sun"}
          size={18}
        />
      </button>
      <span className={cn("flex-1 font-medium", collapsed && "lg:hidden")}>Dark mode</span>
      <span className={cn(collapsed && "lg:hidden")}>
        <Toggle
          checked={theme === "dark"}
          onChange={(v) => setTheme(v ? "dark" : "light")}
          label="Dark mode"
        />
      </span>
    </div>
  );
}

function UserMenu({ user, onSignOut }: { user: Me; onSignOut: () => void }) {
  const router = useRouter();
  const collapsed = useUi((u) => u.collapsed);
  return (
    <DropdownMenu
      align="start"
      header={user.email}
      trigger={
        <button
          type="button"
          title={user.name}
          className={cn(
            "mt-1 flex items-center gap-2.5 rounded-[14px] bg-s1 p-2.5 text-left outline-none hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2",
            collapsed && "lg:size-10 lg:justify-center lg:bg-transparent lg:p-0",
          )}
        >
          <Avatar
            name="AR"
            size={collapsed ? 30 : 32}
          />
          <span
            className={cn("flex min-w-0 flex-1 flex-col leading-tight", collapsed && "lg:hidden")}
          >
            <b className="truncate text-[13px]">{user.name}</b>
            <small className="truncate text-[11px] text-t3">Owner · Internal</small>
          </span>
          <Icon
            name="sort"
            size={14}
            className={cn("text-t3", collapsed && "lg:hidden")}
          />
        </button>
      }
      items={[
        { icon: "settings", label: "Settings", onSelect: () => router.push("/settings") },
        { icon: "users", label: "Team", onSelect: () => router.push("/team") },
        "separator",
        { icon: "logout", label: "Sign out", onSelect: onSignOut },
      ]}
    />
  );
}

export function SidebarFooter({ user, onSignOut }: { user: Me; onSignOut: () => void }) {
  const collapsed = useUi((u) => u.collapsed);
  return (
    <div
      className={cn(
        "mt-auto flex flex-col gap-0.5 border-t border-line pt-3",
        collapsed && "lg:items-center",
      )}
    >
      {HELP.map((h) => (
        <button
          key={h.label}
          type="button"
          title={h.label}
          onClick={() => toast(h.message)}
          className={cn(nav, collapsed && navCol)}
        >
          <Icon
            name={h.icon}
            size={18}
          />
          <span className={cn("flex-1 text-left", collapsed && "lg:hidden")}>{h.label}</span>
        </button>
      ))}
      <ThemeRow />
      <UserMenu
        user={user}
        onSignOut={onSignOut}
      />
    </div>
  );
}
