import type { ChannelReport } from "@/lib/api/types";
import { Card } from "@/components/card/card";
import { SectionHead } from "@/components/layout/section-head";
import { Poster } from "@/components/media/poster";

export function ChannelTopPosts({ posts }: { posts: ChannelReport["topPosts"] }) {
  return (
    <Card>
      <SectionHead title="Post teratas" />
      <ul className="flex flex-col gap-2.5">
        {posts.map((p) => (
          <li
            key={p.title}
            className="flex items-start gap-3 rounded-xl bg-s2 p-3"
          >
            <Poster
              seed={p.title}
              width={40}
              height={52}
              radius={8}
            />
            <div className="flex min-w-0 flex-1 flex-col">
              <b className="text-[13px]">{p.title}</b>
              <span className="text-xs text-t3">Hook: {p.hook}</span>
            </div>
            <b className="text-[13px]">{p.views}</b>
          </li>
        ))}
      </ul>
    </Card>
  );
}
