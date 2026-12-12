"use client";

import { useUi } from "@/lib/stores/ui-store";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { EmptyState } from "@/components/empty/empty-state";
import { ErrorState } from "@/components/empty/error-state";
import { PageHead } from "@/components/layout/page-head";
import { Skeleton } from "@/components/loading/skeleton";
import { Segmented } from "@/components/tabs/segmented";
import { AssetsGrid } from "@/modules/Assets/components/assets-grid";
import { AssetsTable } from "@/modules/Assets/components/assets-table";
import { AssetsToolbar } from "@/modules/Assets/components/assets-toolbar";
import { DriveCard } from "@/modules/Assets/components/drive-card";
import { FolderGrid } from "@/modules/Assets/components/folder-grid";
import { SelectionBar } from "@/modules/Assets/components/selection-bar";
import { StorageCard } from "@/modules/Assets/components/storage-card";
import { useAssetLibrary } from "@/modules/Assets/hooks/useAssetLibrary";
import { useDrive } from "@/modules/Assets/hooks/useDrive";
import { VIEW_OPTIONS } from "@/modules/Assets/utils/constant";

export function Assets() {
  const openModal = useUi((u) => u.openModal);
  const lib = useAssetLibrary();
  const drive = useDrive();
  const { query, list } = lib;

  return (
    <>
      <PageHead
        title="Asset Library"
        subtitle="Renders, 3D sets, voice-overs, music and brand files for Bia Studio."
        actions={
          <>
            <Segmented
              label="View"
              value={lib.view}
              onChange={lib.setView}
              options={VIEW_OPTIONS}
            />
            {!drive.connected && (
              <Button
                icon="plug"
                onClick={drive.toggle}
              >
                Connect Drive
              </Button>
            )}
            <Button
              variant="primary"
              icon="upload"
              onClick={() => openModal("upload")}
            >
              Upload
            </Button>
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <StorageCard />
        <DriveCard
          connected={drive.connected}
          onToggle={drive.toggle}
        />
      </div>

      <AssetsToolbar lib={lib} />
      <FolderGrid
        active={lib.folder}
        onPick={lib.setFolder}
      />

      {!!lib.selected.length && (
        <SelectionBar
          count={lib.selected.length}
          onDelete={() => void lib.deleteSelected()}
          onClear={lib.clearSelection}
        />
      )}

      {query.isPending && <Skeleton className="h-64" />}
      {query.isError && (
        <ErrorState
          message={query.error.message}
          onRetry={() => query.refetch()}
        />
      )}
      {query.isSuccess && !list.length && (
        <Card>
          <EmptyState
            icon="folder"
            title="No files here"
            hint={lib.folder ? "This folder is empty." : "Upload footage, voices or brand files."}
            action={
              <Button
                icon="upload"
                onClick={() => openModal("upload")}
              >
                Upload
              </Button>
            }
          />
        </Card>
      )}
      {query.isSuccess && !!list.length && lib.view === "grid" && (
        <AssetsGrid
          assets={list}
          selected={lib.selected}
          onToggle={lib.toggle}
        />
      )}
      {query.isSuccess && !!list.length && lib.view === "list" && (
        <AssetsTable
          assets={list}
          selected={lib.selected}
          onToggle={lib.toggle}
        />
      )}
    </>
  );
}
