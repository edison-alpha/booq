import { format, isSameDay } from "date-fns";
import type { CalendarState } from "@/modules/Calendar/hooks/useCalendar";
import { DayCell } from "@/modules/Calendar/components/day-cell";

export function MonthGrid({ cal }: { cal: CalendarState }) {
  return (
    <div
      role="grid"
      aria-label={cal.label}
    >
      <div className="grid grid-cols-7 border-b border-white/5 text-center text-xs text-t3">
        {cal.weekDays.map((d) => (
          <div
            key={d.toISOString()}
            className="py-2"
            role="columnheader"
          >
            {format(d, "EEE")}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cal.monthDays.map((d) => (
          <DayCell
            key={d.toISOString()}
            day={d}
            month={cal.cursor}
            posts={cal.postsOn(d)}
            events={cal.eventsOn(d)}
            onOpenEvent={cal.openEvent}
            google={cal.googleOn(d).length}
            selected={isSameDay(d, cal.selected)}
            onSelect={() => cal.setSelected(d)}
          />
        ))}
      </div>
    </div>
  );
}
