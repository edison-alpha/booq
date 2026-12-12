"use client";

import { toast } from "sonner";
import { usePostAction, usePosts } from "@/lib/api/hooks";
import type { Platform } from "@/lib/api/types";
import { Card } from "@/components/card/card";
import { SectionHead } from "@/components/layout/section-head";
import { PostRow } from "@/modules/Calendar/shared/post-row";

const VISIBLE = 8;

export function AccountPostsCard({ platform }: { platform: Platform }) {
  const posts = usePosts();
  const action = usePostAction();
  const mine = (posts.data?.data ?? [])
    .filter((p) => p.platform === platform)
    .sort((x, y) => y.scheduledAt.localeCompare(x.scheduledAt));

  return (
    <Card>
      <SectionHead
        title="Posts on this account"
        subtitle={`${mine.length} post`}
      />
      {!mine.length ? (
        <span className="text-[13px] text-t3">No posts yet.</span>
      ) : (
        <ul className="flex flex-col gap-2">
          {mine.slice(0, VISIBLE).map((p) => (
            <PostRow
              key={p.id}
              post={p}
              onAction={(act) =>
                action.mutate({ id: p.id, action: act }, { onError: (e) => toast.error(e.message) })
              }
            />
          ))}
        </ul>
      )}
    </Card>
  );
}
