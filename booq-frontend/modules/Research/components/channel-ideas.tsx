import Link from "next/link";
import { Button } from "@/components/button/button";
import { Card } from "@/components/card/card";
import { SectionHead } from "@/components/layout/section-head";

export function ChannelIdeas({ ideas }: { ideas: string[] }) {
  return (
    <Card>
      <SectionHead
        title="Ideas for booq"
        subtitle="Derived from this channel's patterns"
      />
      <ul className="flex flex-col gap-2">
        {ideas.map((idea) => (
          <li
            key={idea}
            className="flex items-center gap-2 text-[13px]"
          >
            <span className="flex-1">{idea}</span>
            <Link href="/">
              <Button
                size="sm"
                variant="quiet"
                icon="bot"
              >
                Minta agent
              </Button>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
