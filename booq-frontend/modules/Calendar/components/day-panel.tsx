import Link from "next/link";
import { format } from "date-fns";
import type { GoogleEvent } from "@/lib/api/connect";
import type { Post } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { PostRow } from "@/modules/Calendar/shared/post-row";

type Props = {
  day: Date;
  posts: Post[];
  /** Events already in the connected Google Calendar on this day. Null while it is not connected. */
  google?: { events: GoogleEvent[] } | null;
  onAction: (id: string, kind: "approve" | "retry" | "delete") => void;
};

export function DayPanel({ day, posts, google, onAction }: Props) {
  return (
    <Card>
      <b className="capitalize">{format(day, "EEEE, d MMMM")}</b>
      {posts.length ? (
        <ul className="flex flex-col gap-2">
          {posts.map((p) => (
            <PostRow
              key={p.id}
              post={p}
              onAction={(kind) => onAction(p.id, kind)}
            />
          ))}
        </ul>
      ) : (
        <>
          <span className="text-[13px] text-t3">No posts on this day.</span>
          <Link href="/composer">
            <Button
              size="sm"
              icon="plus"
            >
              Schedule a post
            </Button>
          </Link>
        </>
      )}
      {google && (
        <div className="flex flex-col gap-1.5 border-t border-white/5 pt-3">
          <span className="text-xs font-semibold text-t2">On your Google Calendar</span>
          {google.events.length === 0 ? (
            <span className="text-xs text-t3">Nothing else is booked this day.</span>
          ) : (
            <ul className="flex flex-col gap-1">
              {google.events.map((e) => (
                <li
                  key={e.id}
                  className="flex items-baseline gap-2 text-[13px]"
                >
                  <span className="w-12 shrink-0 text-xs text-t3">
                    {e.allDay ? "All day" : format(new Date(e.start), "HH:mm")}
                  </span>
                  {e.link ? (
                    <a
                      href={e.link}
                      target="_blank"
                      rel="noreferrer"
                      className="min-w-0 truncate underline-offset-2 hover:underline"
                    >
                      {e.title}
                    </a>
                  ) : (
                    <span className="min-w-0 truncate">{e.title}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}
