import { isSameMonth } from "date-fns";
import type { Post, PostStatus } from "@/lib/api/types";
import { Card } from "@/components/card/card";
import { POST_STATUS } from "@/modules/Calendar/utils/constant";

export function MonthSummaryCard({ posts, month }: { posts: Post[]; month: Date }) {
  return (
    <Card>
      <b>This month</b>
      {(Object.keys(POST_STATUS) as PostStatus[]).map((status) => (
        <div
          key={status}
          className="flex items-center text-[13px]"
        >
          <span className="flex-1 text-t2">{POST_STATUS[status].label}</span>
          <b>
            {
              posts.filter(
                (p) => p.status === status && isSameMonth(new Date(p.scheduledAt), month),
              ).length
            }
          </b>
        </div>
      ))}
    </Card>
  );
}
