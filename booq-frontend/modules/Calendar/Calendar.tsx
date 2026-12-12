"use client";

import Link from "next/link";
import { DndContext, DragOverlay } from "@dnd-kit/core";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { ErrorState } from "@/components/empty/error-state";
import { PageHead } from "@/components/layout/page-head";
import { Skeleton } from "@/components/loading/skeleton";
import { CalendarToolbar } from "@/modules/Calendar/components/calendar-toolbar";
import { DayPanel } from "@/modules/Calendar/components/day-panel";
import { FailedPostsCard } from "@/modules/Calendar/components/failed-posts-card";
import { ListView } from "@/modules/Calendar/components/list-view";
import { MonthGrid } from "@/modules/Calendar/components/month-grid";
import { MonthSummaryCard } from "@/modules/Calendar/components/month-summary-card";
import { WeekGrid } from "@/modules/Calendar/components/week-grid";
import { useCalendar } from "@/modules/Calendar/hooks/useCalendar";
import { PostChip } from "@/modules/Calendar/shared/post-chip";

export function CalendarView() {
  const cal = useCalendar();
  const { query } = cal;

  return (
    <>
      <PageHead
        title="Calendar"
        subtitle="All scheduled and published posts. Drag a post to another day to reschedule it."
        actions={
          <Link href="/composer">
            <Button
              variant="primary"
              icon="plus"
            >
              New post
            </Button>
          </Link>
        }
      />
      <CalendarToolbar cal={cal} />

      {query.isPending && <Skeleton className="h-[520px]" />}
      {query.isError && (
        <ErrorState
          message={query.error.message}
          onRetry={() => query.refetch()}
        />
      )}
      {query.isSuccess && (
        <DndContext
          sensors={cal.sensors}
          onDragStart={(e) => cal.startDrag(e.active.id)}
          onDragEnd={cal.onDragEnd}
          onDragCancel={cal.cancelDrag}
        >
          <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
            <Card
              flush
              className="overflow-hidden"
            >
              {cal.view === "month" && <MonthGrid cal={cal} />}
              {cal.view === "week" && <WeekGrid cal={cal} />}
              {cal.view === "list" && (
                <ListView
                  posts={cal.posts}
                  onAction={cal.runAction}
                />
              )}
            </Card>
            <div className="flex flex-col gap-4">
              {cal.view !== "list" && (
                <DayPanel
                  day={cal.selected}
                  posts={cal.postsOn(cal.selected)}
                  google={
                    cal.google.data?.connected ? { events: cal.googleOn(cal.selected) } : null
                  }
                  onAction={cal.runAction}
                />
              )}
              <FailedPostsCard posts={cal.failed} />
              <MonthSummaryCard
                posts={cal.posts}
                month={cal.cursor}
              />
            </div>
          </div>
          <DragOverlay>{cal.dragging && <PostChip post={cal.dragging} />}</DragOverlay>
        </DndContext>
      )}
    </>
  );
}
