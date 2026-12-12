import type { Asset } from "@/lib/api/types";
import { Card } from "@/components/card/card";
import { Icon } from "@/components/icon/icon";
import { storageParts, sizeMb } from "@/modules/Assets/utils/helpers";

const fmt = (mb: number) => (mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`);

/** What the library really holds, added up from the asset list. */
export function StorageCard({ assets }: { assets: Asset[] }) {
  const parts = storageParts(assets);
  const total = assets.reduce((n, a) => n + sizeMb(a), 0);
  return (
    <Card className="flex-row items-center gap-4">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-s2">
        <Icon
          name="server"
          size={22}
        />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="flex text-sm">
          <b className="flex-1">Storage</b>
          <span className="text-[13px] text-t3">
            {assets.length} {assets.length === 1 ? "file" : "files"} · {fmt(total)}
          </span>
        </div>
        <div className="flex h-2 overflow-hidden rounded-full bg-s3">
          {parts.map(([label, color, mb]) => (
            <i
              key={label}
              title={label}
              style={{ width: `${total ? (mb / total) * 100 : 0}%`, background: color }}
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-t2">
          {parts.map(([label, color, mb]) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5"
            >
              <i
                className="size-2 rounded-full"
                style={{ background: color }}
              />
              {label} {fmt(mb)}
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}
