import { IconName } from "@/lib/icons";

export type Tab = "disc" | "mine";

export type NavItem = {
  href: string;
  modal?: "connectors";
  label: string;
  icon: IconName;
  badge?: "pipeline" | "jobs" | "composer" | "calendar" | "connectors" | "team";
};
