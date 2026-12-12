import type { Metadata } from "next";
import { AccountDetailView } from "@/modules/Accounts/AccountDetail";

export const metadata: Metadata = { title: "Account detail" };

export default async function AccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AccountDetailView id={id} />;
}
