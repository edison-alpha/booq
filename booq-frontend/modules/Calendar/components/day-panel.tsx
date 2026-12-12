import Link from "next/link";
import { format } from "date-fns";
import type { Post } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { PostRow } from "@/modules/Calendar/shared/post-row";

type Props = {
  day: Date;
  posts: Post[];
  onAction: (id: string, kind: "approve" | "retry" | "delete") => void;
};

export function DayPanel({ day, posts, onAction }: Props) {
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
    </Card>
  );
}
