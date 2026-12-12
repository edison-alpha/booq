import type { Metadata } from "next";
import { AccountsView } from "@/modules/Accounts/Accounts";

export const metadata: Metadata = { title: "Accounts" };

export default function AccountsPage() {
  return <AccountsView />;
}
