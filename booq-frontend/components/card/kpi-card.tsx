import { Icon } from "@/components/icon/icon";
import { Card } from "@/components/card/card";
import type { IconName } from "@/lib/icons";

export function Kpi({
  icon,
  label,
  value,
  delta,
}: {
  icon: IconName;
  label: string;
  value: string;
  delta?: string;
}) {
  return (
    <Card>
      <div className="flex items-center gap-2 text-xs text-t3">
        <Icon
          name={icon}
          size={14}
        />
        {label}
      </div>
      <b className="text-[26px] font-semibold leading-none">{value}</b>
      {delta && <span className="text-xs text-green">{delta}</span>}
    </Card>
  );
}
