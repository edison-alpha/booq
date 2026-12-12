"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileViewer } from "@/components/media/file-viewer";
import { toast } from "sonner";
import { downloadAssets } from "@/lib/api/connect";
import { useShorts } from "@/lib/api/hooks";
import { useAsset } from "@/lib/api/resources";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { BackLink } from "@/components/layout/back-link";
import { PageHead } from "@/components/layout/page-head";
import { Skeleton } from "@/components/loading/skeleton";
import { NotFound } from "@/components/not-found/not-found";
import { AssetDeleteButton } from "@/modules/Assets/components/asset-delete-button";
import { AssetDetailsCard } from "@/modules/Assets/components/asset-details-card";
import { AssetUsedInCard } from "@/modules/Assets/components/asset-used-in-card";
import { Thumb } from "@/modules/Assets/components/thumb";

export function AssetDetail({ id }: { id: string }) {
  const query = useAsset(id);
  const shorts = useShorts().data?.data ?? [];
  const router = useRouter();
  const [viewing, setViewing] = useState<number | null>(null);

  if (query.isPending) return <Skeleton className="h-96" />;
  if (query.isError)
    return (
      <NotFound
        what="File"
        backHref="/assets"
        backLabel="Asset library"
      />
    );

  const asset = query.data;
  return (
    <>
      <BackLink href="/assets">Asset library</BackLink>
      <PageHead
        title={asset.name}
        subtitle={`${asset.kind} · ${asset.size} · ${asset.folder}`}
        actions={
          <>
            <Button
              size="sm"
              icon="download"
              onClick={() => downloadAssets([asset.id]).catch((e: Error) => toast.error(e.message))}
            >
              Download
            </Button>
            <Button
              size="sm"
              variant="primary"
              icon="film"
              onClick={() => router.push("/script")}
            >
              Use in a script
            </Button>
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <button
            type="button"
            onClick={() => setViewing(0)}
            aria-label={`View ${asset.name}`}
            className="block w-full rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-blue2"
          >
            <Thumb
              a={asset}
              tall={380}
            />
          </button>
          <FileViewer
            files={[
              {
                id: asset.id,
                name: asset.name,
                url: asset.url ?? null,
                mime: asset.mime,
                kind: asset.kind,
                size: asset.size,
              },
            ]}
            index={viewing}
            onIndex={setViewing}
            onDownload={(f) => downloadAssets([f.id]).catch((e: Error) => toast.error(e.message))}
          />
        </Card>
        <div className="flex flex-col gap-4">
          <AssetDetailsCard asset={asset} />
          <AssetUsedInCard shorts={shorts.filter((s) => asset.usedIn.includes(s.title))} />
          <AssetDeleteButton id={asset.id} />
        </div>
      </div>
    </>
  );
}
