"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useUpdateAsset } from "@/lib/api/resources";
import type { Asset } from "@/lib/api/types";
import { useUi } from "@/lib/stores/ui-store";
import { Card } from "@/components/card/card";
import { InputField } from "@/components/input/input-field";
import { KV } from "@/components/layout/kv";
import { Select } from "@/components/select/select";
import { FOLDERS } from "@/modules/Assets/utils/constant";

export function AssetDetailsCard({ asset }: { asset: Asset }) {
  const update = useUpdateAsset();
  const workspace = useUi((u) => u.workspace);
  const [draft, setDraft] = useState<string | null>(null);

  const saveName = () => {
    const name = draft?.trim();
    if (name && name !== asset.name) {
      update.mutate({ id: asset.id, name }, { onSuccess: () => toast.success("Renamed.") });
    }
    setDraft(null);
  };

  return (
    <Card>
      <h2 className="text-[15px] font-bold">Details</h2>
      <KV label="Type">{asset.kind}</KV>
      <KV label="Size">{asset.size}</KV>
      <KV label="Length">{asset.duration ?? "n/a"}</KV>
      <KV label="Source">{asset.meta || "Uploaded"}</KV>
      <KV label="Workspace">{workspace}</KV>
      <KV label="Folder">
        <Select
          label="Folder"
          variant="ghost"
          value={asset.folder}
          options={FOLDERS.map((f) => f[0])}
          onChange={(folder) =>
            update.mutate({ id: asset.id, folder }, { onSuccess: () => toast.success("Moved.") })
          }
        />
      </KV>
      <InputField
        id="asset-name"
        label="Name"
        value={draft ?? asset.name}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={saveName}
      />
    </Card>
  );
}
