import { Card } from "@/components/card/card";
import { Icon } from "@/components/icon/icon";
import { storageParts } from "@/modules/Assets/utils/helpers";

const USED_GB = 62.4;
const TOTAL_GB = 100;

export function StorageCard() {
  const parts = storageParts(USED_GB);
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
            {USED_GB} GB of {TOTAL_GB} GB
          </span>
        </div>
        <div className="flex h-2 overflow-hidden rounded-full bg-s3">
          {parts.map(([label, color, gb]) => (
            <i
              key={label}
              title={label}
              style={{ width: `${gb}%`, background: color }}
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-t2">
          {parts.map(([label, color, gb]) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5"
            >
              <i
                className="size-2 rounded-full"
                style={{ background: color }}
              />
              {label} {Math.round(gb)} GB
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}
