import type { IconName } from "@/lib/icons";

export const SECTIONS = [
  { id: "general", label: "General", icon: "settings" },
  { id: "voice", label: "Brand voice", icon: "mic" },
  { id: "posting", label: "Posting", icon: "send" },
  { id: "notifications", label: "Notifications", icon: "bell" },
  { id: "billing", label: "Billing and plan", icon: "card" },
  { id: "keys", label: "API keys", icon: "key" },
  { id: "security", label: "Security", icon: "shield" },
  { id: "danger", label: "Delete workspace", icon: "trash" },
] as const satisfies readonly { id: string; label: string; icon: IconName }[];

export const LANGS = ["Indonesian", "English", "Both"] as const;

export const ZONES = ["Asia/Jakarta (WIB)", "Asia/Makassar (WITA)", "Asia/Jayapura (WIT)"];

export const TIMES = ["19:00 and 12:30", "Best times from analytics", "09:00"];

// Plan limits are mock numbers until billing exists.
export const USAGE = { credits: [2620, 5000], minutes: [312, 400], storage: [38, 100] } as const;

export const INVOICES = [
  ["Dec 4, 2026", "Pro plan, December", "$49.00"],
  ["Nov 4, 2026", "Pro plan, November", "$49.00"],
  ["Oct 4, 2026", "Pro plan, October", "$49.00"],
];
