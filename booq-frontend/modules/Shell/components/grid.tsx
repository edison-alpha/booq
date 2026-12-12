"use client";

import { type Connector } from "@/lib/connectors-catalog";
import { Row } from "@/modules/Shell/components/row";

export function Grid({ items }: { items: Connector[] }) {
  return (
    <div className="grid gap-x-3 gap-y-0.5 md:grid-cols-2">
      {items.map((x) => (
        <Row
          key={x.id}
          x={x}
        />
      ))}
    </div>
  );
}
