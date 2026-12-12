"use client";

export function Metric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-s2 p-2">
      <b className="block text-base">{value}</b>
      <span className="text-[11px] text-t3">{label}</span>
      {sub && <span className="block text-[11px] text-green">{sub}</span>}
    </div>
  );
}
