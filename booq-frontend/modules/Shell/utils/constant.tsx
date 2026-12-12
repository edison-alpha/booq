import { type AssetKind } from "@/lib/api/types";
import type { IconName } from "@/lib/icons";
import { type ModalKey } from "@/lib/stores/ui-store";
import type { NavItem } from "@/modules/Shell/@types/type";

export const PAGE_NAMES: Record<string, string> = {
  analytics: "analytics",
  pipeline: "the pipeline",
  shorts: "this short",
  jobs: "jobs",
  calendar: "the calendar",
  research: "research",
  accounts: "accounts",
  inbox: "the inbox",
  assets: "the asset library",
  script: "this script",
  composer: "this post",
  team: "the team",
  workspaces: "workspaces",
  integrations: "connectors",
  settings: "settings",
};

export const KINDS: { kind: AssetKind; icon: IconName; hint: string }[] = [
  { kind: "Video", icon: "film", hint: "MP4, MOV" },
  { kind: "Audio", icon: "music", hint: "MP3, WAV" },
  { kind: "Image", icon: "image", hint: "PNG, JPG" },
  { kind: "Brand", icon: "star", hint: "SVG, fonts" },
];

export const PAGES: [string, string, IconName][] = [
  ["Home", "/", "home"],
  ["Analytics", "/analytics", "chart"],
  ["Content Pipeline", "/pipeline", "kanban"],
  ["AI Script Studio", "/script", "script"],
  ["Channel Research", "/research", "radar"],
  ["Jobs", "/jobs", "jobs"],
  ["Composer", "/composer", "send"],
  ["Calendar", "/calendar", "calendar"],
  ["Accounts", "/accounts", "link"],
  ["Connectors", "/integrations", "plug"],
  ["Team", "/team", "users"],
  ["Workspaces", "/workspaces", "building"],
  ["Settings", "/settings", "settings"],
];

export const NAV: { group: string; items: NavItem[] }[] = [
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
      {
        href: "/integrations",
        modal: "connectors",
        label: "Connectors",
        icon: "plug",
        badge: "connectors",
      },
      { href: "/team", label: "Team", icon: "users", badge: "team" },
      { href: "/workspaces", label: "Workspaces", icon: "building" },
      { href: "/settings", label: "Settings", icon: "settings" },
    ],
  },
];

export const TITLES: Record<string, string> = {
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

export const PARENT: Record<string, [string, string]> = {
  shorts: ["/pipeline", "Content Pipeline"],
  jobs: ["/jobs", "Jobs"],
  accounts: ["/accounts", "Accounts"],
  research: ["/research", "Channel Research"],
  assets: ["/assets", "Files"],
  team: ["/team", "Team"],
  workspaces: ["/workspaces", "Workspaces"],
  integrations: ["/integrations", "Connectors"],
};

export const PRIMARY: Record<
  string,
  { label: string; icon: IconName; modal?: ModalKey; href?: string }
> = {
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

export const nav =
  "relative flex min-h-[38px] w-full items-center gap-3 rounded-xl px-2.5 text-[14px] font-medium text-t2 transition-colors hover:bg-s1 hover:text-t1";

export const navCol = "lg:size-10 lg:min-h-10 lg:justify-center lg:rounded-[14px] lg:p-0";

export const HOME_LINKS = [
  { href: "/", icon: "bot", label: "Home" },
  { href: "/analytics", icon: "chart", label: "Analytics" },
] as const;
