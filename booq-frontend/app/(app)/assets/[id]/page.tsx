import type { Metadata } from "next";
import { AssetDetail } from "@/modules/Assets/AssetDetail";

export const metadata: Metadata = { title: "Asset" };

export default async function AssetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AssetDetail id={id} />;
}
