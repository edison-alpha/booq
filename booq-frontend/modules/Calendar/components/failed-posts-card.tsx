import Link from "next/link";
import type { Post } from "@/lib/api/types";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";

export function FailedPostsCard({ posts }: { posts: Post[] }) {
  if (!posts.length) return null;
  return (
    <Card className="border border-red/30">
      <b>
        {posts.length} failed {posts.length === 1 ? "post" : "posts"}
      </b>
      <span className="text-[13px] text-t2">
        {[...new Set(posts.map((p) => p.platform))].join(" and ")} need attention.
      </span>
      <Link href="/accounts">
        <Button
          size="sm"
          icon="link"
        >
          Open Accounts
        </Button>
      </Link>
    </Card>
  );
}
