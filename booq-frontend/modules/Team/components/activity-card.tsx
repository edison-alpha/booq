import type { Member } from "@/lib/api/types";
import { Avatar } from "@/components/avatar/avatar";
import { Card } from "@/components/card/card";
import { ACTIVITY } from "@/modules/Team/utils/constant";

export function ActivityCard({ members }: { members: Member[] }) {
  return (
    <Card>
      {ACTIVITY.map(([who, what, when]) => (
        <div
          key={what}
          className="flex items-center gap-3 text-[13px]"
        >
          <Avatar
            name={who}
            size={26}
          />
          <span className="flex-1">
            <b>{members.find((m) => m.id === who)?.name.split(" ")[0] ?? who}</b> {what}
          </span>
          <span className="text-xs text-t3">{when}</span>
        </div>
      ))}
    </Card>
  );
}
