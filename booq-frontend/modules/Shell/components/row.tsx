"use client";

import { toast } from "sonner";
import { useConnectors } from "@/lib/stores/connectors-store";
import { type Connector } from "@/lib/connectors-catalog";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/icon/icon";
import { Logo } from "@/components/icon/logo";
import { Mark } from "@/modules/Shell/shared/mark";

export function Row({ x }: { x: Connector }) {
  const on = useConnectors((s) => !!s.on[x.id]);
  const toggle = useConnectors((s) => s.toggle);
  const verb = x.kit ? ["Add", "Added"] : ["Connect", "Connected"];
  const flip = () => {
    const nowOn = toggle(x.id);
    if (nowOn)
      toast.success(
        `${x.name} ${x.kit ? "added" : "connected"} in the demo. Nothing is sent to a real service.`,
      );
    else toast(`${x.name} ${x.kit ? "removed" : "disconnected"}`);
  };
  return (
    <div className="group flex items-center gap-3 rounded-2xl p-2.5 hover:bg-s2">
      <Mark x={x} />
      <div className="flex min-w-0 flex-1 flex-col">
        <b className="truncate text-sm">{x.name}</b>
        <span className="truncate text-[13px] text-t2">{x.description}</span>
        {x.kit && (
          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-t3">
            {x.kit.logos.map((l) => (
              <Logo
                key={l}
                name={l}
                size={13}
              />
            ))}
            +{x.kit.more} · {x.kit.skills} skills
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={flip}
        aria-pressed={on}
        aria-label={
          on
            ? `${x.name}: ${verb[1]}. Click to ${x.kit ? "remove" : "disconnect"}`
            : `${verb[0]} ${x.name}`
        }
        className={cn(
          "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-blue2",
          on
            ? "bg-green/15 text-green hover:bg-red/15 hover:text-red"
            : "bg-s3 text-t1 hover:bg-s4",
        )}
      >
        {on && (
          <Icon
            name="check"
            size={14}
          />
        )}
        {on ? verb[1] : verb[0]}
      </button>
    </div>
  );
}
