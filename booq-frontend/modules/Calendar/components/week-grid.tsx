import { format, isToday } from "date-fns";
import { cn } from "@/lib/cn";
import type { CalendarState } from "@/modules/Calendar/hooks/useCalendar";
import { WeekColumn } from "@/modules/Calendar/components/week-column";

const HOURS = Array.from({ length: 14 }, (_, i) => `${String(8 + i).padStart(2, "0")}:00`);

export function WeekGrid({ cal }: { cal: CalendarState }) {
  return (
    <div className="grid grid-cols-[48px_repeat(7,1fr)]">
      <span />
      {cal.weekDays.map((d) => (
        <button
          key={d.toISOString()}
          type="button"
          onClick={() => cal.setSelected(d)}
          className={cn(
            "py-2 text-center text-xs",
            isToday(d) ? "font-bold text-blue2" : "text-t2",
          )}
        >
          {format(d, "EEE d")}
        </button>
      ))}
      <div className="flex flex-col text-right text-[11px] text-t3">
        {HOURS.map((hour) => (
          <span
            key={hour}
            className="h-11 pr-2"
          >
            {hour}
          </span>
        ))}
      </div>
      {cal.weekDays.map((d) => (
        <WeekColumn
          key={d.toISOString()}
          day={d}
          posts={cal.postsOn(d)}
          events={cal.eventsOn(d)}
          onOpenEvent={cal.openEvent}
        />
      ))}
    </div>
  );
}
