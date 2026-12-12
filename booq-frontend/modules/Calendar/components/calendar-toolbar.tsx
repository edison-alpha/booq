import { Button, IconButton } from "@/components/button/button";
import { Segmented } from "@/components/tabs/segmented";
import { PlatformFilter } from "@/modules/Calendar/components/platform-filter";
import type { CalendarState } from "@/modules/Calendar/hooks/useCalendar";
import { VIEW_OPTIONS } from "@/modules/Calendar/utils/constant";

export function CalendarToolbar({ cal }: { cal: CalendarState }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        onClick={cal.goToday}
      >
        Today
      </Button>
      <IconButton
        icon="chevronLeft"
        label="Previous"
        small
        onClick={() => cal.step(-1)}
      />
      <IconButton
        icon="chevronRight"
        label="Next"
        small
        onClick={() => cal.step(1)}
      />
      <b className="min-w-40 text-lg capitalize">{cal.label}</b>
      <span className="flex-1" />
      <PlatformFilter
        active={cal.platforms}
        onToggle={cal.togglePlatform}
      />
      <Segmented
        label="View"
        value={cal.view}
        onChange={cal.setView}
        options={VIEW_OPTIONS}
      />
    </div>
  );
}
