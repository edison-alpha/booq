"use client";

import { type Connector } from "@/lib/connectors-catalog";
import { Icon } from "@/components/icon/icon";
import { Logo } from "@/components/icon/logo";

export function Mark({ x, size = 44 }: { x: Connector; size?: number }) {
  if (x.kit || x.custom) {
    return (
      <span
        className="grid shrink-0 place-items-center rounded-xl bg-s3 text-t2"
        style={{ width: size, height: size }}
      >
        <Icon
          name={x.custom ? "plug" : "layers"}
          size={Math.round(size * 0.45)}
        />
      </span>
    );
  }
  return (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-xl bg-s3"
      style={{ width: size, height: size }}
    >
      <Logo
        name={x.id}
        size={Math.round(size * 0.6)}
      />
    </span>
  );
}
