"use client";

import { useWorkspaces } from "@/lib/api/resources";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { useUi } from "@/lib/stores/ui-store";
import { Button, IconButton } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { Notifications } from "@/modules/Shell/components/notifications";
import { WorkspaceTile } from "@/modules/Shell/components/workspace-tile";
import { PARENT, PRIMARY, TITLES } from "@/modules/Shell/utils/constant";

function Breadcrumb() {
  const path = usePathname();
  const workspace = useUi((u) => u.workspace);
  const current = useWorkspaces().data?.data.find((w) => w.name === workspace);
  const parts = path.split("/");
  const seg = parts[1] ?? "";
  const parent = PARENT[seg];
  const leaf = parent && parts.length > 2 ? decodeURIComponent(parts[2]) : null;
  return (
    <div className="flex min-w-0 items-center gap-2 text-sm text-t2">
      <WorkspaceTile
        name={workspace}
        icon={current?.icon}
        color={current?.color}
        size={20}
      />
      <span className="hidden sm:inline">{workspace}</span>
      <Icon
        name="chevronRight"
        size={14}
        className="text-t3"
      />
      {parent && leaf ? (
        <>
          <Link
            href={parent[0]}
            className="hover:text-t1"
          >
            {parent[1]}
          </Link>
          <Icon
            name="chevronRight"
            size={14}
            className="text-t3"
          />
          <b className="truncate text-t1">{leaf}</b>
        </>
      ) : (
        <b className="truncate text-t1">{TITLES[seg] ?? "booq"}</b>
      )}
    </div>
  );
}

function SearchTrigger() {
  const openModal = useUi((u) => u.openModal);
  return (
    <button
      type="button"
      onClick={() => openModal("palette")}
      className="hidden h-10 w-full max-w-sm items-center gap-2.5 rounded-full bg-s1 px-4 text-left text-[13px] text-t3 outline-none hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2 md:flex"
    >
      <Icon
        name="search"
        size={16}
      />
      <span className="flex-1 truncate">Search posts, videos, jobs, accounts...</span>
      <kbd className="rounded-md bg-s2 px-1.5 py-0.5 text-[11px]">⌘K</kbd>
    </button>
  );
}

function PrimaryAction() {
  const path = usePathname();
  const openModal = useUi((u) => u.openModal);
  const primary = PRIMARY[path.split("/")[1] ?? ""];
  if (!primary) return null;
  if (primary.modal)
    return (
      <Button
        variant="primary"
        icon={primary.icon}
        className="max-sm:hidden"
        onClick={() => openModal(primary.modal!)}
      >
        {primary.label}
      </Button>
    );
  return (
    <Link
      href={primary.href!}
      className="max-sm:hidden"
    >
      <Button
        variant="primary"
        icon={primary.icon}
      >
        {primary.label}
      </Button>
    </Link>
  );
}

export function Topbar() {
  const path = usePathname();
  const setMobileNav = useUi((u) => u.setMobileNav);
  return (
    <header
      className={cn(
        "sticky top-0 z-40 flex items-center gap-3 bg-tbbg px-4 py-3 backdrop-blur-xl sm:px-8",
        path === "/" && "hidden",
      )}
    >
      <IconButton
        icon="sidebar"
        label="Open menu"
        className="lg:hidden"
        onClick={() => setMobileNav(true)}
      />
      <Breadcrumb />
      <span className="flex-1" />
      <SearchTrigger />
      <span className="flex-1" />
      <Notifications />
      <PrimaryAction />
    </header>
  );
}
