"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import * as Popover from "@radix-ui/react-popover";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { api, ApiError } from "@/lib/api/client";
import { useAccounts, useJobs, useMe, usePosts, useShorts } from "@/lib/api/hooks";
import { useIntegrations, useMarkRead, useMembers, useNotifications, useWorkspaces } from "@/lib/api/resources";
import { cn } from "@/lib/cn";
import type { IconName } from "@/lib/icons";
import { ACTIVE_STATUSES, relative } from "@/components/jobs/job-meta";
import { useUi, type ModalKey } from "@/lib/stores/ui-store";
import { Button, IconButton } from "@/components/ui/button";
import { Icon, Logo } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/primitives";
import { Toggle } from "@/components/ui/overlay";
import { ErrorState } from "@/components/ui/states";
import { GlobalOverlays } from "./overlays";
import { toast } from "sonner";
import { useConnectors } from "@/lib/stores/connectors-store";

type NavItem = { href: string; modal?: "connectors"; label: string; icon: IconName; badge?: "pipeline" | "jobs" | "composer" | "calendar" | "connectors" | "team" };

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Create",
    items: [
      { href: "/pipeline", label: "Content Pipeline", icon: "kanban", badge: "pipeline" },
      { href: "/script", label: "AI Script Studio", icon: "script" },
      { href: "/research", label: "Channel Research", icon: "radar" },
      { href: "/jobs", label: "Jobs", icon: "jobs", badge: "jobs" },
    ],
  },
  {
    group: "Publish",
    items: [
      { href: "/composer", label: "Composer", icon: "send", badge: "composer" },
      { href: "/calendar", label: "Calendar", icon: "calendar", badge: "calendar" },
      { href: "/accounts", label: "Accounts", icon: "link" },
    ],
  },
  {
    group: "Workspace",
    items: [
      { href: "/integrations", modal: "connectors", label: "Connectors", icon: "plug", badge: "connectors" },
      { href: "/team", label: "Team", icon: "users", badge: "team" },
      { href: "/workspaces", label: "Workspaces", icon: "building" },
      { href: "/settings", label: "Settings", icon: "settings" },
    ],
  },
];

const TITLES: Record<string, string> = {
  "": "Home",
  analytics: "Analytics",
  pipeline: "Content Pipeline",
  shorts: "Content Pipeline",
  script: "AI Script Studio",
  research: "Channel Research",
  jobs: "Jobs",
  composer: "Composer",
  calendar: "Calendar",
  accounts: "Accounts",
  inbox: "Inbox",
  assets: "Files",
  integrations: "Connectors",
  team: "Team",
  workspaces: "Workspaces",
  settings: "Settings",
  onboarding: "Get started",
};
const PARENT: Record<string, [string, string]> = {
  shorts: ["/pipeline", "Content Pipeline"],
  jobs: ["/jobs", "Jobs"],
  accounts: ["/accounts", "Accounts"],
  research: ["/research", "Channel Research"],
  assets: ["/assets", "Files"],
  team: ["/team", "Team"],
  workspaces: ["/workspaces", "Workspaces"],
  integrations: ["/integrations", "Connectors"],
};

const PRIMARY: Record<string, { label: string; icon: IconName; modal?: ModalKey; href?: string }> = {
  pipeline: { label: "New short", icon: "plus", modal: "newshort" },
  shorts: { label: "New short", icon: "plus", modal: "newshort" },
  jobs: { label: "New job", icon: "plus", modal: "newjob" },
  composer: { label: "Schedule posts", icon: "calendar", href: "/calendar" },
  calendar: { label: "Schedule post", icon: "plus", href: "/composer" },
  research: { label: "New research", icon: "radar", href: "/research" },
  analytics: { label: "Export report", icon: "download", href: "/analytics?tab=overview" },
  inbox: { label: "Mark all read", icon: "check", href: "/inbox" },
  assets: { label: "Upload", icon: "upload", modal: "upload" },
  integrations: { label: "Add custom MCP", icon: "plus", modal: "mcp" },
  workspaces: { label: "New workspace", icon: "plus", modal: "newworkspace" },
  accounts: { label: "Connect account", icon: "plus", modal: "connect" },
  team: { label: "Invite people", icon: "plus", modal: "invite" },
};

const nav = "relative flex min-h-[38px] w-full items-center gap-3 rounded-xl px-2.5 text-[14px] font-medium text-t2 transition-colors hover:bg-s1 hover:text-t1";
const navCol = "lg:size-10 lg:min-h-10 lg:justify-center lg:rounded-[14px] lg:p-0";

function WorkspaceTile({ name, size = 28 }: { name: string; size?: number }) {
  const cover = name === "Bay Kitchen" ? "cat" : name === "Pet Lab Personal" ? "gecko" : "snake";
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/media/${cover}.jpg`} alt="" width={size} height={size} className="shrink-0 object-cover" style={{ width: size, height: size, borderRadius: Math.round(size / 4) }} />;
}

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const me = useMe();
  const { theme, setTheme, collapsed, toggleCollapsed, mobileNav, setMobileNav, workspace, setWorkspace, openModal, modal } = useUi();
  const shorts = useShorts();
  const jobs = useJobs();
  const posts = usePosts();
  const accounts = useAccounts();
  const integrations = useIntegrations();
  const connectorsOn = useConnectors((c) => Object.keys(c.on).length);
  const members = useMembers();
  const workspaces = useWorkspaces();

  useEffect(() => {
    if (me.error instanceof ApiError && me.error.status === 401) router.replace("/signin");
  }, [me.error, router]);
  useEffect(() => {
    setMobileNav(false);
  }, [path, setMobileNav]);

  async function signOut() {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      router.replace("/signin");
    }
  }

  if (me.error && !(me.error instanceof ApiError && me.error.status === 401)) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <ErrorState message={me.error.message} onRetry={() => me.refetch()} />
      </div>
    );
  }
  if (!me.data) return <div className="min-h-screen" aria-busy="true" aria-label="Loading session" />;

  const counts: Record<NonNullable<NavItem["badge"]>, number | null> = {
    pipeline: shorts.data?.data.filter((s) => s.stage !== "Published").length ?? null,
    jobs: jobs.data?.data.filter((j) => ACTIVE_STATUSES.includes(j.status)).length ?? null,
    composer: shorts.data?.data.filter((s) => s.stage === "Ready to post").length ?? null,
    calendar: posts.data?.data.filter((p) => new Date(p.scheduledAt) > new Date()).length ?? null,
    connectors: connectorsOn,
    team: members.data?.data.length ?? null,
  };

  const seg = path.split("/")[1] ?? "";
  const user = me.data;
  const current = workspaces.data?.data.find((w) => w.name === workspace);
  const primary = PRIMARY[seg];
  const parent = PARENT[seg];
  const isDetail = !!parent && path.split("/").length > 2;
  const crumbLeaf = isDetail ? decodeURIComponent(path.split("/")[2]) : null;

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-blue focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-60 flex flex-col gap-1 overflow-y-auto overflow-x-hidden border-r border-line bg-sbbg p-3 pt-4 transition-[width,transform] duration-200",
          collapsed ? "w-[68px] lg:items-center lg:px-0" : "w-[264px]",
          "max-lg:w-[280px]",
          mobileNav ? "max-lg:translate-x-0" : "max-lg:-translate-x-full",
        )}
      >
        <div className={cn("flex shrink-0 items-center gap-2.5 px-1.5 pb-2.5 text-[17px] font-bold", collapsed && "lg:flex-col lg:px-0")}>
          <Logo name="booq" size={28} />
          <span className={cn(collapsed && "lg:hidden")}>
            boo<b className="text-blue2">q</b>
          </span>
          <span className={cn("flex-1", collapsed && "lg:hidden")} />
          <IconButton icon="sidebar" tone="plain" small label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={toggleCollapsed} className="max-lg:hidden" />
        </div>

        <div className={cn("grid shrink-0 grid-cols-2 gap-1 rounded-full bg-s1 p-1", collapsed && "lg:flex lg:flex-col lg:gap-1 lg:bg-transparent lg:p-0")}>
          {([["/", "bot", "Home"], ["/analytics", "chart", "Analytics"]] as const).map(([href, ic, t]) => {
            const on = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined} title={t} aria-label={t} className={cn("flex h-8 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold", collapsed && "lg:size-10 lg:rounded-[14px]", on ? "bg-s3 text-t1" : "text-t2 hover:text-t1")}>
                <Icon name={ic} size={collapsed ? 18 : 16} />
                <span className={cn(collapsed && "lg:hidden")}>{t}</span>
              </Link>
            );
          })}
        </div>

        <Dropdown.Root>
          <Dropdown.Trigger className={cn("flex w-full shrink-0 items-center gap-2.5 rounded-xl bg-s1 p-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-blue2", collapsed && "lg:size-10 lg:justify-center lg:rounded-[14px] lg:bg-transparent lg:p-0")} title="Switch workspace">
            <WorkspaceTile name={workspace} />
            <span className={cn("flex min-w-0 flex-1 flex-col leading-tight", collapsed && "lg:hidden")}>
              <b className="truncate text-[13px]">{workspace}</b>
              <small className="truncate text-[11px] text-t3">
                {accounts.data?.data.length ?? 0} accounts · {current?.members ?? 1} members
              </small>
            </span>
            <Icon name="sort" size={14} className={cn("text-t3", collapsed && "lg:hidden")} />
          </Dropdown.Trigger>
          <Dropdown.Portal>
            <Dropdown.Content sideOffset={6} align="start" className="z-[80] dd">
              {(workspaces.data?.data ?? []).map((w) => (
                <Dropdown.Item key={w.id} onSelect={() => setWorkspace(w.name)} className="mi">
                  <WorkspaceTile name={w.name} size={24} />
                  <span className="flex-1">{w.name}</span>
                  {w.name === workspace && <Icon name="check" size={14} className="text-blue2" />}
                </Dropdown.Item>
              ))}
              <Dropdown.Separator className="my-1 h-px bg-line" />
              <Dropdown.Item onSelect={() => openModal("newworkspace")} className="mi">
                <Icon name="plus" size={16} /> New workspace
              </Dropdown.Item>
              <Dropdown.Item onSelect={() => router.push("/settings")} className="mi">
                <Icon name="settings" size={16} /> Workspace settings
              </Dropdown.Item>
              <Dropdown.Item onSelect={() => router.push("/workspaces")} className="mi">
                <Icon name="building" size={16} /> All workspaces
              </Dropdown.Item>
            </Dropdown.Content>
          </Dropdown.Portal>
        </Dropdown.Root>

        <nav aria-label="Main" className={cn("flex flex-col gap-0.5", collapsed && "lg:items-center")}>
          {NAV.map((g) => (
            <div key={g.group} className="flex flex-col gap-0.5">
              <div className={cn("px-2.5 pb-1 pt-3 text-xs text-t3", collapsed && "lg:mx-auto lg:my-2.5 lg:h-px lg:w-8 lg:bg-line lg:p-0 lg:text-[0px]")}>{g.group}</div>
              {g.items.map((n) => {
                const on = path === n.href || path.startsWith(n.href + "/") || (n.href === "/pipeline" && path.startsWith("/shorts"));
                const count = n.badge ? counts[n.badge] : null;
                const badge = count !== null && (
                  <span className={cn("relative rounded-full px-2 text-xs", n.badge === "jobs" && count > 0 ? "bg-blue text-white" : "bg-s2 text-t2", collapsed && "lg:absolute lg:-right-2 lg:-top-1 lg:h-[17px] lg:min-w-[17px] lg:px-1 lg:text-[10px] lg:leading-[17px]")}>{count}</span>
                );
                if (n.modal) {
                  return (
                    <button key={n.href} type="button" title={n.label} aria-haspopup="dialog" onClick={() => openModal(n.modal!)} className={cn(nav, modal === n.modal && "bg-s2 text-t1", collapsed && navCol)}>
                      <Icon name={n.icon} size={18} className="relative" />
                      <span className={cn("relative flex-1 truncate text-left", collapsed && "lg:hidden")}>{n.label}</span>
                      {badge}
                    </button>
                  );
                }
                return (
                  <Link key={n.href} href={n.href} title={n.label} aria-current={on ? "page" : undefined} className={cn(nav, on && "text-t1", collapsed && navCol)}>
                    {on && <motion.span layoutId="nav-on" className="absolute inset-0 rounded-xl bg-s2" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
                    <Icon name={n.icon} size={18} className="relative" />
                    <span className={cn("relative flex-1 truncate", collapsed && "lg:hidden")}>{n.label}</span>
                    {count !== null && (
                      <span className={cn("relative rounded-full px-2 text-xs", n.badge === "jobs" && count > 0 ? "bg-blue text-white" : "bg-s2 text-t2", collapsed && "lg:absolute lg:-right-2 lg:-top-1 lg:h-[17px] lg:min-w-[17px] lg:px-1 lg:text-[10px] lg:leading-[17px]")}>
                        {count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className={cn("mt-auto flex flex-col gap-0.5 border-t border-line pt-3", collapsed && "lg:items-center")}>
          {([["Docs", "doc", "Docs open in a new tab in the real app."], ["Get help", "help", "Help chat is not part of this build."]] as const).map(([t, ic, msg]) => (
            <button key={t} type="button" title={t} onClick={() => toast(msg)} className={cn(nav, collapsed && navCol)}>
              <Icon name={ic} size={18} />
              <span className={cn("flex-1 text-left", collapsed && "lg:hidden")}>{t}</span>
            </button>
          ))}
          <div className={cn("flex min-h-[38px] items-center gap-3 px-2.5 text-t2", collapsed && "lg:size-10 lg:justify-center lg:p-0")}>
            <button type="button" aria-label="Toggle theme" title="Toggle theme" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} className="outline-none focus-visible:ring-2 focus-visible:ring-blue2"><Icon name={theme === "dark" ? "moon" : "sun"} size={18} /></button>
            <span className={cn("flex-1 font-medium", collapsed && "lg:hidden")}>Dark mode</span>
            <span className={cn(collapsed && "lg:hidden")}>
              <Toggle checked={theme === "dark"} onChange={(v) => setTheme(v ? "dark" : "light")} label="Dark mode" />
            </span>
          </div>
          <Dropdown.Root>
            <Dropdown.Trigger title={user.name} className={cn("mt-1 flex items-center gap-2.5 rounded-[14px] bg-s1 p-2.5 text-left outline-none hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2", collapsed && "lg:size-10 lg:justify-center lg:bg-transparent lg:p-0")}>
              <Avatar name="AR" size={collapsed ? 30 : 32} />
              <span className={cn("flex min-w-0 flex-1 flex-col leading-tight", collapsed && "lg:hidden")}>
                <b className="truncate text-[13px]">{user.name}</b>
                <small className="truncate text-[11px] text-t3">Owner · Internal</small>
              </span>
              <Icon name="sort" size={14} className={cn("text-t3", collapsed && "lg:hidden")} />
            </Dropdown.Trigger>
            <Dropdown.Portal>
              <Dropdown.Content sideOffset={6} align="start" className="z-[80] dd">
                <div className="px-2.5 py-2 text-xs text-t3">{user.email}</div>
                <Dropdown.Item onSelect={() => router.push("/settings")} className="mi">
                  <Icon name="settings" size={16} /> Settings
                </Dropdown.Item>
                <Dropdown.Item onSelect={() => router.push("/team")} className="mi">
                  <Icon name="users" size={16} /> Team
                </Dropdown.Item>
                <Dropdown.Separator className="my-1 h-px bg-line" />
                <Dropdown.Item onSelect={signOut} className="mi">
                  <Icon name="logout" size={16} /> Sign out
                </Dropdown.Item>
              </Dropdown.Content>
            </Dropdown.Portal>
          </Dropdown.Root>
        </div>
      </aside>

      <AnimatePresence>
        {mobileNav && <motion.div className="fixed inset-0 z-55 bg-black/55 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileNav(false)} />}
      </AnimatePresence>

      <div className={cn("flex min-h-screen flex-col transition-[margin] duration-200", collapsed ? "lg:ml-[68px]" : "lg:ml-[264px]")}>
        <header className={cn("sticky top-0 z-40 flex items-center gap-3 bg-tbbg px-4 py-3 backdrop-blur-xl sm:px-8", path === "/" && "hidden")}>
          <IconButton icon="sidebar" label="Open menu" className="lg:hidden" onClick={() => setMobileNav(true)} />
          <div className="flex min-w-0 items-center gap-2 text-sm text-t2">
            <WorkspaceTile name={workspace} size={20} />
            <span className="hidden sm:inline">{workspace}</span>
            <Icon name="chevronRight" size={14} className="text-t3" />
            {parent && crumbLeaf ? (
              <>
                <Link href={parent[0]} className="hover:text-t1">
                  {parent[1]}
                </Link>
                <Icon name="chevronRight" size={14} className="text-t3" />
                <b className="truncate text-t1">{crumbLeaf}</b>
              </>
            ) : (
              <b className="truncate text-t1">{TITLES[seg] ?? "booq"}</b>
            )}
          </div>
          <span className="flex-1" />
          <button
            onClick={() => openModal("palette")}
            className="hidden h-10 w-full max-w-sm items-center gap-2.5 rounded-full bg-s1 px-4 text-left text-[13px] text-t3 outline-none hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2 md:flex"
          >
            <Icon name="search" size={16} />
            <span className="flex-1 truncate">Search posts, videos, jobs, accounts...</span>
            <kbd className="rounded-md bg-s2 px-1.5 py-0.5 text-[11px]">⌘K</kbd>
          </button>
          <span className="flex-1" />
          <Notifications />
          {primary &&
            (primary.modal ? (
              <Button variant="primary" icon={primary.icon} className="max-sm:hidden" onClick={() => openModal(primary.modal!)}>
                {primary.label}
              </Button>
            ) : (
              <Link href={primary.href!} className="max-sm:hidden">
                <Button variant="primary" icon={primary.icon}>
                  {primary.label}
                </Button>
              </Link>
            ))}
        </header>
        <motion.main key={path} id="main" className={cn("flex w-full flex-col", path === "/" ? "max-w-none" : "max-w-[1520px] gap-4 px-4 pb-14 pt-4 sm:px-8")} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }}>
          {children}
        </motion.main>
      </div>
      <GlobalOverlays />
    </>
  );
}

function Notifications() {
  const q = useNotifications();
  const read = useMarkRead();
  const router = useRouter();
  const unread = q.data?.data.some((n) => n.unread) ?? false;
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button aria-label={unread ? "Notifications, unread" : "Notifications"} className="relative grid size-10 place-items-center rounded-full bg-s1 outline-none hover:bg-s2 focus-visible:ring-2 focus-visible:ring-blue2">
          <Icon name="bell" size={18} />
          {unread && <i className="absolute right-2.5 top-2.5 size-2 rounded-full bg-blue" />}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} className="z-[80] w-[360px] max-w-[92vw] dd">
          <div className="flex items-center px-2.5 py-2">
            <b className="flex-1">Notifications</b>
            <Button size="sm" variant="quiet" disabled={!unread} onClick={() => read.mutate()}>
              Mark all read
            </Button>
          </div>
          <ul className="flex max-h-96 flex-col overflow-y-auto">
            {(q.data?.data ?? []).map((n) => (
              <li key={n.id}>
                <Popover.Close asChild>
                  <button onClick={() => router.push(n.href)} className="flex w-full items-start gap-2.5 rounded-xl p-2.5 text-left hover:bg-s4">
                    <i className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.unread ? "bg-blue" : "bg-transparent")} />
                    <span className="flex flex-1 flex-col">
                      <b className="text-[13px]">{n.title}</b>
                      <span className="text-xs text-t2">{n.detail}</span>
                    </span>
                    <span className="text-xs text-t3">{relative(n.at)}</span>
                  </button>
                </Popover.Close>
              </li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
