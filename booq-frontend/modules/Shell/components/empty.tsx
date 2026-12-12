"use client";

import { Icon } from "@/components/icon/icon";

export function Empty({
  icon,
  title,
  hint,
}: {
  icon: "plug" | "search";
  title: string;
  hint: string;
}) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-2xl bg-s2 px-4 py-9 text-center">
      <Icon
        name={icon}
        size={22}
        className="text-t3"
      />
      <b>{title}</b>
      <span className="text-[13px] text-t2">{hint}</span>
    </div>
  );
}
