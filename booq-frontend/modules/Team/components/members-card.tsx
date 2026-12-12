"use client";

import { useRouter } from "next/navigation";
import type { Member } from "@/lib/api/types";
import { Avatar } from "@/components/avatar/avatar";
import { Card } from "@/components/card/card";
import { EmptyState } from "@/components/empty/empty-state";
import { SearchInput } from "@/components/input/search-input";
import { MemberMenu } from "@/modules/Team/components/member-menu";
import { RoleSelect } from "@/modules/Team/components/role-select";
import { TwoFactor } from "@/modules/Team/components/two-factor";
import { ago } from "@/modules/Team/utils/helpers";

type Props = { members: Member[]; search: string; onSearch: (value: string) => void };

function MemberRow({ m }: { m: Member }) {
  const router = useRouter();
  return (
    <tr
      onClick={() => router.push(`/team/${m.id}`)}
      className="cursor-pointer border-t border-white/5 hover:bg-s2/50"
    >
      <td className="px-4 py-3">
        <span className="flex items-center gap-2.5">
          <Avatar
            name={m.id}
            size={30}
          />
          <span className="flex flex-col">
            <b>{m.name}</b>
            <span className="text-xs text-t3">{m.email}</span>
          </span>
        </span>
      </td>
      <td className="px-2">
        <RoleSelect m={m} />
      </td>
      <td className="px-2 text-t2 max-lg:hidden">{m.workspaces.length} workspaces</td>
      <td className="px-2 max-md:hidden">
        <TwoFactor v={m.twoFactor} />
      </td>
      <td className="px-2 text-t2 max-lg:hidden">{ago(m.lastActive)}</td>
      <td className="pr-3">
        <MemberMenu m={m} />
      </td>
    </tr>
  );
}

export function MembersCard({ members, search, onSearch }: Props) {
  return (
    <Card flush>
      <div className="flex items-center gap-2 p-4">
        <div className="flex-1">
          <h2 className="font-bold">Members</h2>
          <span className="text-xs text-t3">{members.length} people</span>
        </div>
        <SearchInput
          label="Search people"
          placeholder="Search people"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          className="w-48"
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-left text-xs text-t3">
              <th className="px-4 py-2.5 font-medium">Name</th>
              <th className="px-2 font-medium">Role</th>
              <th className="px-2 font-medium max-lg:hidden">Workspaces</th>
              <th className="px-2 font-medium max-md:hidden">Two-step sign-in</th>
              <th className="px-2 font-medium max-lg:hidden">Last active</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <MemberRow
                key={m.id}
                m={m}
              />
            ))}
          </tbody>
        </table>
      </div>
      {!members.length && (
        <EmptyState
          icon="users"
          title="No one matches"
          hint="Try a different name or email."
        />
      )}
    </Card>
  );
}
