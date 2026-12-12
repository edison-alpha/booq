"use client";

export function Heat({ data }: { data: number[][] }) {
  const max = Math.max(1, ...data.flat());
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return (
    <div
      role="img"
      aria-label="Heatmap of activity by weekday and hour"
      className="flex flex-col gap-1"
    >
      {data.map((row, d) => (
        <div
          key={d}
          className="flex items-center gap-1"
        >
          <span className="w-8 text-[11px] text-t3">{days[d]}</span>
          <div className="grid flex-1 grid-cols-[repeat(24,1fr)] gap-0.5">
            {row.map((v, h) => (
              <span
                key={h}
                title={`${days[d]} ${String(h).padStart(2, "0")}:00`}
                className="aspect-square rounded-[3px] bg-blue"
                style={{ opacity: 0.08 + (v / max) * 0.92 }}
              />
            ))}
          </div>
        </div>
      ))}
      <div className="ml-9 flex justify-between text-[11px] text-t3">
        <span>00:00</span>
        <span>12:00</span>
        <span>23:00</span>
      </div>
    </div>
  );
}
