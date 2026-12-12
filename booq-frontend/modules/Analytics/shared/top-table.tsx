"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type Analytics } from "@/lib/api/types";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { openOnClick } from "@/lib/row-nav";
import { compact } from "@/modules/Analytics/utils/helpers";

export function TopTable({ a, limit }: { a: Analytics; limit?: number }) {
  const router = useRouter();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-left text-xs text-t3">
            <th className="px-4 py-2 font-medium">Short</th>
            <th className="px-2 py-2 font-medium">Platform</th>
            <th className="px-2 py-2 text-right font-medium">Views</th>
            <th className="px-2 py-2 text-right font-medium">Engagement</th>
            <th className="px-4 py-2 text-right font-medium">Komentar</th>
          </tr>
        </thead>
        <tbody>
          {a.topShorts.slice(0, limit).map((s) => (
            <tr
              key={s.id}
              onClick={openOnClick(() => router.push(`/shorts/${s.id}`))}
              className="cursor-pointer border-t border-white/5 hover:bg-s2/60"
            >
              <td className="px-4 py-2.5">
                <Link
                  href={`/shorts/${s.id}`}
                  className="font-bold hover:underline"
                >
                  {s.title}
                </Link>
              </td>
              <td className="px-2 py-2.5">
                <PlatformLogos platforms={s.platforms} />
              </td>
              <td className="px-2 py-2.5 text-right tabular-nums">{compact(s.views)}</td>
              <td className="px-2 py-2.5 text-right tabular-nums">{s.engagement.toFixed(1)}%</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{s.comments}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
