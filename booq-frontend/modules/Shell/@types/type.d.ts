import { IconName } from "@/lib/icons";


export type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  badge?: "pipeline" | "jobs" | "composer" | "calendar" | "connectors" | "team";
};
