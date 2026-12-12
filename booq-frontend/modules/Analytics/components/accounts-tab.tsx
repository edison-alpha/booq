"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type Analytics } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { SectionHead } from "@/components/layout/section-head";
import { Card } from "@/components/card/card";
import { ProgressBar } from "@/components/progress/progress-bar";
import { openOnClick } from "@/lib/row-nav";
import { compact } from "@/modules/Analytics/utils/helpers";
import { Bars } from "@/modules/Analytics/shared/bars";

export function AccountsTab({ a }: { a: Analytics }) {
  const router = useRouter();
  return (
    <>
      <Card flush>
        <div className="p-4 pb-0">
          <SectionHead
            title="Accounts"
            subtitle="Click an account for details"
            actions={
              <Link href="/accounts">
                <Button
                  size="sm"
                  icon="plus"
                >
                  Connect account
                </Button>
              </Link>
            }
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-left text-xs text-t3">
                <th className="px-4 py-2 font-medium">Akun</th>
                <th className="px-2 py-2 text-right font-medium">Pengikut</th>
                <th className="px-2 py-2 text-right font-medium">Views</th>
                <th className="px-2 py-2 text-right font-medium">Eng.</th>
                <th className="px-4 py-2 text-right font-medium">Perubahan</th>
              </tr>
            </thead>
            <tbody>
              {a.accounts.map((c) => (
                <tr
                  key={c.id}
                  onClick={openOnClick(() => router.push(`/accounts/${c.id}`))}
                  className="cursor-pointer border-t border-white/5 hover:bg-s2/60"
                >
                  <td className="px-4 py-2.5">
                    <Link
                      href={`/accounts/${c.id}`}
                      className="flex items-center gap-2 font-bold hover:underline"
                    >
                      <PlatformLogos
                        platforms={[c.platform]}
                        size={20}
                      />
                      {c.handle}
                    </Link>
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{compact(c.followers)}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{compact(c.views)}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{c.engagement}%</td>
                  <td
                    className={cn(
                      "px-4 py-2.5 text-right",
                      c.delta === "n/a" ? "text-t3" : "text-green",
                    )}
                  >
                    {c.delta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionHead
            title="Followers per platform"
            subtitle="Dalam ribuan"
          />
          <Bars
            data={a.accounts.map((c) => ({
              label: c.platform,
              value: Math.round(c.followers / 1000),
            }))}
            unit="K"
            label="Followers per platform"
          />
        </Card>
        <Card>
          <SectionHead title="Engagement per platform" />
          {a.accounts.map((c) => (
            <div
              key={c.id}
              className="flex flex-col gap-1.5"
            >
              <div className="flex items-center gap-2 text-[13px]">
                <PlatformLogos
                  platforms={[c.platform]}
                  size={16}
                />
                <span className="flex-1">{c.platform}</span>
                <b>{c.engagement}%</b>
              </div>
              <ProgressBar
                value={c.engagement / 10}
                tone="green"
              />
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}
