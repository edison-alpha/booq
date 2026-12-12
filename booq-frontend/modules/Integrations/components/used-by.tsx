"use client";

import { useState } from "react";
import { Select } from "@/components/select/select";

export function UsedBy({ id, first }: { id: string; first: string }) {
  const [v, setV] = useState(first);
  return (
    <Select
      id={id}
      variant="field"
      label="Used by"
      value={v}
      onChange={setV}
      options={[first, "Agent only", "Everyone"]}
    />
  );
}
