"use client";

import { useState } from "react";
import { IconButton, TextButton } from "@/components/button/button";
import { cn } from "@/lib/cn";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parse = (s: string | null) => {
  if (!s) return null;
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

type Props = { value: string | null; onPick: (value: string | null) => void; clearable?: boolean };

/** Month grid. Weeks start on Monday. */
export function DatePicker({ value, onPick, clearable = true }: Props) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [month, setMonth] = useState(() => {
    const d = parse(value) ?? today;
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const first = (month.getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => addDays(month, i - first));
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  return (
    <div className="w-[264px] p-1">
      <div className="mb-1 flex items-center gap-1">
        <b className="flex-1 pl-2 text-[13px]">
          {MONTHS[month.getMonth()]} {month.getFullYear()}
        </b>
        <IconButton
          icon="chevronLeft"
          label="Previous month"
          tone="plain"
          small
          onClick={() => shift(-1)}
        />
        <IconButton
          icon="chevronRight"
          label="Next month"
          tone="plain"
          small
          onClick={() => shift(1)}
        />
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] text-t3">
        {DAYS.map((d) => (
          <span
            key={d}
            className="py-1"
          >
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((d) => {
          const id = iso(d);
          const out = d.getMonth() !== month.getMonth();
          const sel = id === value;
          const isToday = id === iso(today);
          return (
            <button
              key={id}
              type="button"
              aria-label={id}
              aria-pressed={sel}
              onClick={() => onPick(id)}
              className={cn(
                "grid h-8 place-items-center rounded-full text-[13px] outline-none hover:bg-s3 focus-visible:ring-2 focus-visible:ring-blue2",
                out && "text-t3/60",
                isToday && !sel && "font-bold text-blue2",
                sel && "bg-blue font-semibold text-white hover:bg-blue2",
              )}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
      <div className="mt-1 flex items-center justify-between">
        <TextButton onClick={() => onPick(iso(today))}>Today</TextButton>
        <TextButton onClick={() => onPick(iso(addDays(today, 1)))}>Tomorrow</TextButton>
        {clearable && <TextButton onClick={() => onPick(null)}>Clear</TextButton>}
      </div>
    </div>
  );
}
