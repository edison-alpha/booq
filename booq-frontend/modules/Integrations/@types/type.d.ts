import { GROUPS } from "@/modules/Integrations/utils/constant";

export type Item = {
  id: string;
  name: string;
  group: (typeof GROUPS)[number];
  description: string;
  on: boolean;
  social?: boolean;
  accountId?: string;
  note?: string;
  connect?: "api_key" | "service_url" | "hermes" | "google" | "none";
};
