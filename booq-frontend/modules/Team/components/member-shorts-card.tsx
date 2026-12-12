"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Short } from "@/lib/api/types";
import { STAGE_COLOR } from "@/lib/pipeline-meta";
import { openOnClick } from "@/lib/row-nav";
import { Card } from "@/components/card/card";
import { dueText } from "@/modules/Pipeline/utils/helpers";

export function MemberShortsCard({ shorts }: { shorts: Short[] }) {
  const router = useRouter();
  return (
    <Card flush>
      <h2 className="p-4 font-bold">Shorts they own</h2>
      {shorts.length ? (
        <table className="w-full text-[13px]">
          <tbody>
            {shorts.map((s) => (
              <tr
                key={s.id}
                onClick={openOnClick(() => router.push(`/shorts/${s.id}`))}
                className="cursor-pointer border-t border-white/5 hover:bg-s2/50"
              >
                <td className="px-4 py-2.5">
                  <Link
                    href={`/shorts/${s.id}`}
                    className="font-medium hover:underline"
                  >
                    {s.title}
                  </Link>
                </td>
                <td className="px-2">
                  <span className="inline-flex items-center gap-1.5 text-xs text-t2">
                    <i
                      className="size-2 rounded-full"
                      style={{ background: STAGE_COLOR[s.stage] }}
                    />
                    {s.stage}
                  </span>
                </td>
                <td className="px-4 text-t3 max-md:hidden">{dueText(s)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <span className="px-4 pb-4 text-[13px] text-t3">No shorts yet.</span>
      )}
    </Card>
  );
}
