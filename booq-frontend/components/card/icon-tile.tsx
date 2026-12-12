import { cn } from "@/lib/cn";
import { Icon } from "@/components/icon/icon";
import type { IconName } from "@/lib/icons";

export function IconTile({
  icon,
  size = 40,
  className,
}: {
  icon: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-xl bg-s2 text-t1", className)}
      style={{ width: size, height: size }}
    >
      <Icon
        name={icon}
        size={Math.round(size * 0.46)}
      />
    </span>
  );
}
