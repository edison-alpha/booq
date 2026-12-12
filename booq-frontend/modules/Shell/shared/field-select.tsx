"use client";

import { Select } from "@/components/select/select";

export function FieldSelect({
  id,
  value,
  onChange,
  options,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <Select
      id={id}
      variant="field"
      label={id}
      value={value}
      onChange={onChange}
      options={options}
    />
  );
}
