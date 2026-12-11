"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, RadialBar, RadialBarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAnalytics } from "@/lib/api/hooks";
import { RANGES, type Analytics, type Range } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Icon, PlatformLogos } from "@/components/ui/icon";
import { SectionHead } from "@/components/ui/layout";
import { Card, PageHead, ProgressBar, Skeleton, StatusPill } from "@/components/ui/primitives";
import { ErrorState } from "@/components/ui/states";
import type { IconName } from "@/lib/icons";
import { Select } from "@/components/ui/select";
import { openOnClick } from "@/lib/row-nav";

const TABS = ["overview", "content", "audience", "accounts"] as const;
const TAB_LABEL = { overview: "Overview", content: "Content", audience: "Audience", accounts: "Accounts" } as const;
const RANGE_LABEL: Record<Range, string> = { "7d": "7 days", "30d": "30 days", "90d": "90 days", year: "This year" };
const compact = (n: number) => Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
const TOOLTIP = { contentStyle: { background: "var(--s3)", border: 0, borderRadius: 12 }, labelStyle: { color: "var(--t2)" } };
const GRID = "rgb(128 128 128 / 0.15)";
const COLORS = ["#0052FF", "#EC4899", "#F59E0B", "#10B981", "#8B5CF6", "#06B6D4"];

function Kpi({ icon, label, value, delta }: { icon: IconName; label: string; value: string; delta: string }) {
  return (
    <Card>
      <div className="flex items-center gap-2 text-xs text-t3">
        <Icon name={icon} size={14} />
        {label}
      </div>
      <b className="text-[28px] font-semibold leading-none">{value}</b>
      <span className="text-xs text-green">{delta}</span>
    </Card>
  );
}

function Chart({ label, height = 220, children }: { label: string; height?: number; children: React.ReactElement }) {
  return (
    <div role="img" aria-label={label} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

function Heat({ data }: { data: number[][] }) {
  const max = Math.max(...data.flat());
  const days = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
  return (
    <div role="img" aria-label="Best posting hours heatmap. The peak is around 7 to 8 PM." className="flex flex-col gap-1">
      {data.map((row, d) => (
        <div key={d} className="flex items-center gap-1">
          <span className="w-8 text-[11px] text-t3">{days[d]}</span>
          <div className="grid flex-1 grid-cols-[repeat(24,1fr)] gap-0.5">
            {row.map((v, h) => (
              <span key={h} title={`${days[d]} ${String(h).padStart(2, "0")}:00`} className="aspect-square rounded-[3px] bg-blue" style={{ opacity: 0.08 + (v / max) * 0.92 }} />
            ))}
          </div>
        </div>
      ))}
      <div className="ml-9 flex justify-between text-[11px] text-t3">
        <span>00:00</span>
        <span>12:00</span>
        <span>23:00</span>
      </div>
    </div>
  );
}

function Funnel({ steps }: { steps: Analytics["funnel"] }) {
  const top = steps[0].value;
  return (
    <ol className="flex flex-col gap-2.5">
      {steps.map((s, i) => (
        <li key={s.label} className="flex flex-col gap-1">
          <div className="flex items-center text-[13px]">
            <span className="flex-1 text-t2">{s.label}</span>
            <b>{compact(s.value)}</b>
            {i > 0 && <span className="ml-2 w-12 text-right text-xs text-t3">{((s.value / top) * 100).toFixed(1)}%</span>}
          </div>
          <ProgressBar value={s.value / top} height={10} />
        </li>
      ))}
    </ol>
  );
}

function Bars({ data, label, color = "#0052FF", unit = "%" }: { data: { label: string; value: number }[]; label: string; color?: string; unit?: string }) {
  return (
    <Chart label={label} height={200}>
      <BarChart data={data}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
        <YAxis tickLine={false} axisLine={false} fontSize={12} width={36} tickFormatter={(v: number) => `${v}${unit}`} />
        <Tooltip {...TOOLTIP} cursor={{ fill: "rgb(128 128 128 / 0.1)" }} />
        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
          {data.map((_, i) => (
            <Cell key={i} fill={color} />
          ))}
        </Bar>
      </BarChart>
    </Chart>
  );
}

function Overview({ a }: { a: Analytics }) {
  const pct = a.goal.current / a.goal.target;
  return (
    <>
      <div className="grid items-start gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <SectionHead title="Views per workspace" subtitle="In thousands, all platforms" />
          <div className="flex gap-4 text-xs text-t2">
            {[["Bia Studio", COLORS[0]], ["Bay Kitchen", COLORS[1]], ["Pet Lab", COLORS[2]]].map(([n, c]) => (
              <span key={n} className="flex items-center gap-1.5">
                <i className="size-2 rounded-full" style={{ background: c }} />
                {n}
              </span>
            ))}
          </div>
          <Chart label="Views per workspace over the period, Bia Studio is highest and still rising">
            <AreaChart data={a.viewsSeries}>
              <defs>
                {["Bia", "Bay", "Lab"].map((k, i) => (
                  <linearGradient key={k} id={`g-${k}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLORS[i]} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={COLORS[i]} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} width={40} tickFormatter={(v: number) => `${v}K`} />
              <Tooltip {...TOOLTIP} />
              {["Bia", "Bay", "Lab"].map((k, i) => (
                <Area key={k} dataKey={k} stroke={COLORS[i]} strokeWidth={2} fill={`url(#g-${k})`} />
              ))}
            </AreaChart>
          </Chart>
        </Card>
        <Card>
          <SectionHead title="Monthly goal" subtitle={`${compact(a.goal.target)} views this month`} />
          <div className="relative mx-auto h-44 w-full max-w-60" role="img" aria-label={`${Math.round(pct * 100)} percent of the goal reached`}>
            <ResponsiveContainer>
              <RadialBarChart innerRadius="75%" outerRadius="100%" data={[{ v: pct * 100, fill: COLORS[0] }]} startAngle={210} endAngle={-30}>
                <RadialBar dataKey="v" cornerRadius={10} background={{ fill: "rgb(128 128 128 / 0.2)" }} max={100} />
              </RadialBarChart>
            </ResponsiveContainer>
            <b className="absolute inset-0 grid place-items-center text-3xl">{Math.round(pct * 100)}%</b>
          </div>
          <div className="flex justify-between text-[13px]">
            <span className="text-t3">{compact(a.goal.current)} tercapai</span>
            <span>{a.goal.daysLeft} hari lagi</span>
          </div>
          <span className="text-[13px] text-t2">Dengan laju sekarang target tercapai sekitar tanggal 19. Dua short lagi di Reptile room mempercepatnya.</span>
          <Link href="/">
            <Button size="sm" icon="bot">
              Ask the agent for a plan
            </Button>
          </Link>
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionHead title="Audience funnel" subtitle="From first view to follower" />
          <Funnel steps={a.funnel} />
        </Card>
        <Card>
          <SectionHead title="Retention" subtitle="Average across all shorts. A drop at second 3 points to the hook." />
          <Chart label="Retention drops sharply at second three, then levels off" height={180}>
            <LineChart data={a.retention}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="second" tickLine={false} axisLine={false} fontSize={12} tickFormatter={(v: number) => `${v}s`} />
              <YAxis tickLine={false} axisLine={false} fontSize={12} width={36} tickFormatter={(v: number) => `${v}%`} domain={[0, 100]} />
              <Tooltip {...TOOLTIP} formatter={(v) => [`${v}%`, "Masih menonton"]} labelFormatter={(l) => `Detik ${l}`} />
              <Line dataKey="pct" stroke={COLORS[0]} strokeWidth={2.5} dot={false} />
            </LineChart>
          </Chart>
        </Card>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <SectionHead title="Jam terbaik posting" subtitle="Views per hour, WIB" />
          <Heat data={a.heatmap} />
        </Card>
        <Card flush>
          <div className="p-4 pb-0">
            <SectionHead title="Top shorts" subtitle="This month" />
          </div>
          <TopTable a={a} limit={6} />
        </Card>
      </div>
    </>
  );
}

function TopTable({ a, limit }: { a: Analytics; limit?: number }) {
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
            <tr key={s.id} onClick={openOnClick(() => router.push(`/shorts/${s.id}`))} className="cursor-pointer border-t border-white/5 hover:bg-s2/60">
              <td className="px-4 py-2.5">
                <Link href={`/shorts/${s.id}`} className="font-bold hover:underline">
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

function Content({ a }: { a: Analytics }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {a.series.map((s, i) => (
          <Card key={s.name}>
            <div className="flex items-center gap-2">
              <i className="size-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
              <b className="flex-1">{s.name}</b>
              <StatusPill>{s.shorts} short</StatusPill>
            </div>
            <b className="text-[26px] font-semibold">{compact(s.views)}</b>
            <span className="text-xs text-t3">views from published shorts</span>
            <ProgressBar value={Math.min(1, s.views / 700_000)} />
          </Card>
        ))}
      </div>
      <Card flush>
        <div className="p-4 pb-0">
          <SectionHead title="All published shorts" subtitle="Click a title to open" />
        </div>
        <TopTable a={a} />
      </Card>
      <Card>
        <SectionHead title="Hook length vs 3-second hold" />
        <Bars data={a.hookHold.map((h) => ({ label: h.label, value: h.pct }))} label="Shorter hooks hold more viewers" />
        <span className="text-[13px] text-t2">Hooks under 3 seconds hold 71% of viewers. Claude keeps new hooks under 12 words.</span>
      </Card>
    </>
  );
}

function Audience({ a }: { a: Analytics }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon="globe" label="Negara teratas" value="Indonesia" delta="64%" />
        <Kpi icon="user" label="Usia dominan" value="18 sampai 24" delta="41%" />
        <Kpi icon="clock" label="Rata-rata tonton" value="0:19" delta="+2 dtk" />
        <Kpi icon="repeat" label="Penonton kembali" value="38%" delta="+5 poin" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionHead title="Lokasi penonton" />
          {a.audience.countries.map((c) => (
            <div key={c.name} className="flex flex-col gap-1.5">
              <div className="flex text-[13px]">
                <span className="flex-1">{c.name}</span>
                <b>{c.pct}%</b>
              </div>
              <ProgressBar value={c.pct / 100} />
            </div>
          ))}
        </Card>
        <Card>
          <SectionHead title="Usia" subtitle="Dilaporkan platform" />
          <Bars data={a.audience.ages.map((g) => ({ label: g.label, value: g.pct }))} label="Kelompok usia 18 sampai 24 paling besar" color="#8B5CF6" />
        </Card>
      </div>
      <Card>
        <SectionHead title="When your audience is online" subtitle="All accounts" />
        <Heat data={a.heatmap} />
      </Card>
    </>
  );
}

function AccountsTab({ a }: { a: Analytics }) {
  const router = useRouter();
  return (
    <>
      <Card flush>
        <div className="p-4 pb-0">
          <SectionHead title="Accounts" subtitle="Click an account for details" actions={<Link href="/accounts"><Button size="sm" icon="plus">Connect account</Button></Link>} />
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
                <tr key={c.id} onClick={openOnClick(() => router.push(`/accounts/${c.id}`))} className="cursor-pointer border-t border-white/5 hover:bg-s2/60">
                  <td className="px-4 py-2.5">
                    <Link href={`/accounts/${c.id}`} className="flex items-center gap-2 font-bold hover:underline">
                      <PlatformLogos platforms={[c.platform]} size={20} />
                      {c.handle}
                    </Link>
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{compact(c.followers)}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{compact(c.views)}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{c.engagement}%</td>
                  <td className={cn("px-4 py-2.5 text-right", c.delta === "n/a" ? "text-t3" : "text-green")}>{c.delta}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionHead title="Pengikut per platform" subtitle="Dalam ribuan" />
          <Bars data={a.accounts.map((c) => ({ label: c.platform, value: Math.round(c.followers / 1000) }))} unit="K" label="Pengikut per platform, TikTok terbanyak" />
        </Card>
        <Card>
          <SectionHead title="Engagement per platform" />
          {a.accounts.map((c) => (
            <div key={c.id} className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2 text-[13px]">
                <PlatformLogos platforms={[c.platform]} size={16} />
                <span className="flex-1">{c.platform}</span>
                <b>{c.engagement}%</b>
              </div>
              <ProgressBar value={c.engagement / 10} tone="green" />
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}

export function AnalyticsView() {
  const [tab, setTab] = useQueryState("tab", parseAsStringLiteral(TABS).withDefault("overview"));
  const [range, setRange] = useQueryState("range", parseAsStringLiteral(RANGES).withDefault("30d"));
  const q = useAnalytics(range);

  const exportJson = () => {
    if (!q.data) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(q.data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `analytics-${range}.json`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success("Laporan diunduh.");
  };

  let body: ReactNode;
  if (q.isPending) body = <Skeleton className="h-96" />;
  else if (q.isError) body = <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  else {
    const a = q.data;
    body = (
      <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi icon="eye" label="Total views" value={compact(a.kpis.views)} delta={a.kpis.viewsDelta} />
          <Kpi icon="users" label="Pengikut" value={compact(a.kpis.followers)} delta={a.kpis.followersDelta} />
          <Kpi icon="heart" label="Rata-rata engagement" value={`${a.kpis.engagement}%`} delta={a.kpis.engagementDelta} />
          <Kpi icon="film" label="Short terbit" value={String(a.kpis.published)} delta={a.kpis.publishedDelta} />
        </div>
        {tab === "overview" && <Overview a={a} />}
        {tab === "content" && <Content a={a} />}
        {tab === "audience" && <Audience a={a} />}
        {tab === "accounts" && <AccountsTab a={a} />}
      </>
    );
  }

  return (
    <>
      <PageHead
        title="Analytics"
        subtitle="Performance across accounts and workspaces. Figures here are sample data."
        actions={
          <>
            <Select label="Time range" value={range} onChange={(v) => void setRange(v)} options={RANGES.map((r) => ({ value: r, label: RANGE_LABEL[r] }))} />
            <Button icon="download" onClick={exportJson} disabled={!q.data}>
              Ekspor
            </Button>
          </>
        }
      />
      <div role="tablist" aria-label="Bagian analytics" className="flex gap-1 border-b border-white/5">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => void setTab(t)}
            className={cn("-mb-px border-b-2 px-4 py-2.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-blue2", tab === t ? "border-blue text-t1" : "border-transparent text-t2 hover:text-t1")}
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>
      {body}
    </>
  );
}
