"use client";

import { addDays, format } from "date-fns";
import { parseAsString, useQueryState } from "nuqs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useAccounts, useCreatePosts, useShorts, useSuggestCaption } from "@/lib/api/hooks";
import { usePrefs, useUpdatePrefs } from "@/lib/api/resources";
import { useUi } from "@/lib/stores/ui-store";
import type { Platform } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Icon, PlatformLogos } from "@/components/ui/icon";
import { Poster } from "@/components/ui/media";
import { Segmented, Toggle } from "@/components/ui/overlay";
import { Card, PageHead, Skeleton } from "@/components/ui/primitives";
import { ErrorState } from "@/components/ui/states";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

const LIMIT: Partial<Record<Platform, number>> = { X: 280, Threads: 500 };
type When = "now" | "schedule" | "queue";
type Captions = Partial<Record<Platform | "all", string>>;

const SOUNDS = ["Original audio · Little Explorer", "Trending: Terrarium Lights", "No music"];
const WATCH = ["Everyone", "Followers", "Only me"];
const TIMES = ["09:00", "12:00", "12:30", "18:00", "19:00", "20:30", "21:00"];
const BEST: [string, number][] = [["19:00", 1], ["20:30", 1], ["12:00", 2]];

export function Composer() {
  const [shortParam, setShortParam] = useQueryState("short", parseAsString);
  const shorts = useShorts();
  const accounts = useAccounts();

  if (shorts.isPending || accounts.isPending) return <Skeleton className="h-96" />;
  if (shorts.isError) return <ErrorState message={shorts.error.message} onRetry={() => shorts.refetch()} />;
  if (accounts.isError) return <ErrorState message={accounts.error.message} onRetry={() => accounts.refetch()} />;

  const candidates = shorts.data.data.filter((s) => ["Scripting", "Producing", "Ready to post", "Scheduled"].includes(s.stage));
  const short = candidates.find((s) => s.id === shortParam) ?? candidates.find((s) => s.stage === "Ready to post") ?? candidates[0];

  if (!short)
    return (
      <>
        <PageHead title="Composer" subtitle="Set captions, accounts and schedule before the short goes live." />
        <Card className="items-center py-10 text-center">
          <b>No shorts ready to post</b>
          <span className="text-[13px] text-t2">Finish production in Pipeline, then come back here.</span>
          <Link href="/pipeline">
            <Button>Open Pipeline</Button>
          </Link>
        </Card>
      </>
    );

  return (
    <ComposerForm
      key={short.id}
      short={short}
      candidates={candidates}
      accounts={accounts.data.data}
      onPickShort={(id) => void setShortParam(id)}
    />
  );
}

type ShortLite = NonNullable<ReturnType<typeof useShorts>["data"]>["data"][number];
type AccountLite = NonNullable<ReturnType<typeof useAccounts>["data"]>["data"][number];

function ComposerForm({ short, candidates, accounts, onPickShort }: { short: ShortLite; candidates: ShortLite[]; accounts: AccountLite[]; onPickShort: (id: string) => void }) {
  const router = useRouter();
  const create = useCreatePosts();
  const suggest = useSuggestCaption();
  const prefs = usePrefs();
  const updatePrefs = useUpdatePrefs();
  const workspace = useUi((u) => u.workspace);

  const [selected, setSelected] = useState<string[] | null>(null);
  const [active, setActive] = useState<Platform | null>(null);
  const [same, setSame] = useState(false);
  const [captions, setCaptions] = useState<Captions>({});
  const [ytTitle, setYtTitle] = useState("");
  const [flags, setFlags] = useState({ ai: true, duet: true, auto: false });
  const [when, setWhen] = useState<When>("schedule");
  const [day, setDay] = useState(() => format(addDays(new Date(), 1), "yyyy-MM-dd"));
  const [time, setTime] = useState("19:00");
  const [prev, setPrev] = useState<"TikTok" | "Reels">("TikTok");
  const [cover, setCover] = useState(0);
  const [sound, setSound] = useState(SOUNDS[0]);
  const [watch, setWatch] = useState(WATCH[0]);
  const [firstComment, setFirstComment] = useState("Part 2 is on our profile");
  const [location, setLocation] = useState("Jakarta, Indonesia");

  const chosen = selected ?? accounts.filter((a) => a.status === "Connected").slice(0, 3).map((a) => a.id);
  const chosenAccs = accounts.filter((a) => chosen.includes(a.id));
  const platforms = chosenAccs.map((a) => a.platform);
  const allPlatforms = accounts.map((a) => a.platform);
  const current = active && allPlatforms.includes(active) ? active : (platforms[0] ?? allPlatforms[0]);
  const n = chosen.length;

  const draft = `${short.title}? This is what owners often miss.\n\nSave it for later and follow for part two.`;
  const captionFor = (p: Platform) => (same ? (captions.all ?? draft) : (captions[p] ?? draft));
  const setCaption = (p: Platform, v: string) => setCaptions((c) => (same ? { ...c, all: v } : { ...c, [p]: v }));
  const tags = short.series === "Reptile room" ? ["#cornsnake", "#reptiletok", "#snakesoftiktok", "#petcare", "#reptilekeeper"] : ["#petcare", `#${(short.series ?? "pets").replace(/\s/g, "").toLowerCase()}`, "#pettips", "#fyp"];

  const hasYt = platforms.includes("YouTube");
  const ytMissing = hasYt && !ytTitle.trim();
  const expired = chosenAccs.filter((a) => a.status === "Expired");
  const overLimit = platforms.filter((p) => LIMIT[p] && captionFor(p).length > (LIMIT[p] ?? Infinity));
  const checks: [string, boolean][] = [
    ["9:16 and under 60 seconds", true],
    ["Captions inside the safe area", true],
    [`Music cleared for ${n} platform${n === 1 ? "" : "s"}`, true],
    [ytMissing ? "YouTube title missing" : "YouTube title set", !ytMissing],
    ["Caption under each platform's limit", overLimit.length === 0],
    ...expired.map((a): [string, boolean] => [`${a.platform} needs a new sign-in`, false]),
  ];
  const ready = n > 0 && checks.every(([, ok]) => ok) && (when !== "schedule" || (!!day && !!time));
  const days = Array.from({ length: 14 }, (_, i) => addDays(new Date(), i));
  const prevHandle = accounts.find((a) => a.platform === (prev === "TikTok" ? "TikTok" : "Instagram"))?.handle ?? "@biastudio";

  const submit = () => {
    const caps = Object.fromEntries(platforms.map((p) => [p, captionFor(p)])) as Partial<Record<Platform, string>>;
    create.mutate(
      {
        shortId: short.id,
        accountIds: chosen,
        captions: caps,
        when,
        scheduledAt: when === "schedule" ? new Date(`${day}T${time}:00`).toISOString() : undefined,
        youtubeTitle: ytTitle,
        labelAi: flags.ai,
      },
      {
        onSuccess: () => {
          toast.success(when === "now" ? `${n} post${n === 1 ? "" : "s"} published (simulated).` : `${n} post${n === 1 ? "" : "s"} scheduled.`);
          router.push("/calendar");
        },
        onError: (e) => toast.error(e.message),
      },
    );
  };

  const FLAGS: [keyof typeof flags, string, string][] = [
    ["ai", "Label as AI-generated", "Required by TikTok and YouTube when visuals are generated."],
    ["duet", "Allow Duet and Stitch", "Other creators can remix this video."],
    ["auto", "Auto-reply to first 50 comments", "Agent drafts replies, you approve them in Inbox."],
  ];

  return (
    <>
      <PageHead
        title={`New post: ${short.title}`}
        subtitle={`From ${short.currentJobId ?? short.displayId} · ${short.lengthSec ? `0:${String(short.lengthSec).padStart(2, "0")}` : "0:30"} · 1080×1920`}
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Select label="Short" prefix value={short.id} onChange={onPickShort} className="h-10 max-w-72 bg-s1" options={candidates.map((s) => ({ value: s.id, label: `${s.displayId} · ${s.title}` }))} />
            <Button icon="doc" onClick={() => toast.success("Draft saved.")}>Save draft</Button>
            <Button icon="users" onClick={() => toast.success("Approval requested from your reviewers.")}>Request approval</Button>
          </div>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)] 2xl:grid-cols-[300px_minmax(0,1fr)_340px]">
        <Card>
          <div className="flex items-center gap-2">
            <b className="flex-1 text-base">Preview</b>
            <Segmented label="Preview style" value={prev} onChange={setPrev} options={[{ value: "TikTok", label: "TikTok" }, { value: "Reels", label: "Reels" }]} />
          </div>
          <div className="relative overflow-hidden rounded-[18px]">
            <Poster seed={`${short.id}-${cover}`} height={400} radius={18} play duration={short.lengthSec ? `0:${String(short.lengthSec).padStart(2, "0")}` : "0:30"} />
            {current && (
              <div className="absolute inset-x-3 bottom-9 flex flex-col text-xs text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]">
                <b>{prevHandle}</b>
                <span className="line-clamp-2">
                  {captionFor(current).split("\n")[0]} {tags.slice(0, 2).join(" ")}
                </span>
              </div>
            )}
          </div>
          <span className="text-[13px] text-t2">Cover frame</span>
          <div className="flex gap-1.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <button key={i} aria-label={`Cover frame ${i + 1}`} aria-pressed={cover === i} onClick={() => setCover(i)} className={cn("flex-1 rounded-[10px] border-2 outline-none focus-visible:ring-2 focus-visible:ring-blue2", cover === i ? "border-blue2" : "border-transparent")}>
                <Poster seed={`${short.id}-${i}`} height={62} radius={8} />
              </button>
            ))}
          </div>
        </Card>

        <Card className="gap-3.5">
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Platform">
            {accounts.map((a) => {
              const on = chosen.includes(a.id);
              const warn = on && ((a.platform === "YouTube" && ytMissing) || a.status === "Expired");
              return (
                <button
                  key={a.id}
                  role="tab"
                  aria-selected={current === a.platform}
                  onClick={() => setActive(a.platform)}
                  className={cn("flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-blue2", current === a.platform ? "bg-s3 text-t1" : "text-t2 hover:bg-s2", !on && "opacity-50")}
                >
                  <PlatformLogos platforms={[a.platform]} size={16} />
                  {a.platform}
                  {on && <i className={cn("size-1.5 rounded-full", warn ? "bg-amber" : "bg-green")} />}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-3 rounded-[14px] bg-s2 p-3 text-[13px] text-t2">
            <Icon name="wand" size={16} className="shrink-0 text-blue2" />
            <span className="flex-1">Claude wrote a caption for each platform from the script. Edit one, or keep them in sync.</span>
            <Toggle label="Same caption everywhere" checked={same} onChange={setSame} />
            <span className="hidden text-xs text-t3 xl:block">Same caption everywhere</span>
          </div>
          {current && (
            <>
              <div className="flex items-center text-[13px]">
                <label htmlFor="caption" className="flex-1 text-t2">
                  Caption{same ? "" : ` · ${current}`}
                </label>
                <span className={cn(overLimit.includes(current) ? "text-red" : "text-t3")}>
                  {captionFor(current).length} / {LIMIT[current] ?? 2200}
                </span>
              </div>
              <div className="flex flex-col gap-2.5 rounded-xl bg-s2 p-3.5 focus-within:ring-1 focus-within:ring-blue2">
                <textarea id="caption" rows={6} value={captionFor(current)} onChange={(e) => setCaption(current, e.target.value)} className="resize-none bg-transparent text-sm leading-relaxed outline-none" />
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((t) => (
                    <button key={t} onClick={() => setCaption(current, `${captionFor(current).trimEnd()} ${t}`)} className="rounded-full bg-s3 px-2.5 py-1 text-xs text-blue2 hover:bg-s4">
                      {t}
                    </button>
                  ))}
                  <button
                    disabled={suggest.isPending}
                    onClick={() => suggest.mutate({ title: short.title, platform: current, series: short.series }, { onSuccess: (r) => setCaption(current, r.caption), onError: (e) => toast.error(e.message) })}
                    className="rounded-full border border-dashed border-s4 px-2.5 py-1 text-xs text-t2 hover:text-t1 disabled:opacity-50"
                  >
                    {suggest.isPending ? "Writing..." : "+ Suggest"}
                  </button>
                </div>
              </div>
              <div>
                <Button size="sm" icon="wand" disabled={suggest.isPending} onClick={() => suggest.mutate({ title: short.title, platform: current, series: short.series }, { onSuccess: (r) => setCaption(current, r.caption), onError: (e) => toast.error(e.message) })}>
                  Rewrite with Claude
                </Button>
              </div>
            </>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Labeled label="Sound" id="c-sound">
              <Select id="c-sound" variant="field" label="Sound" value={sound} onChange={setSound} options={SOUNDS} />
            </Labeled>
            <Labeled label="Who can watch" id="c-watch">
              <Select id="c-watch" variant="field" label="Who can watch" value={watch} onChange={setWatch} options={WATCH} />
            </Labeled>
            <Labeled label="First comment" id="c-first">
              <input id="c-first" value={firstComment} onChange={(e) => setFirstComment(e.target.value)} className={fieldInput} />
            </Labeled>
            <Labeled label="Location" id="c-loc">
              <input id="c-loc" value={location} onChange={(e) => setLocation(e.target.value)} className={fieldInput} />
            </Labeled>
          </div>
          <div className="flex flex-col gap-3.5 rounded-[14px] bg-s2 p-3.5">
            {FLAGS.map(([k, t, d]) => (
              <div key={k} className="flex items-center gap-3">
                <span className="flex flex-1 flex-col">
                  <b className="text-[13px]">{t}</b>
                  <span className="text-xs text-t3">{d}</span>
                </span>
                <Toggle label={t} checked={flags[k]} onChange={(v) => setFlags((f) => ({ ...f, [k]: v }))} />
              </div>
            ))}
          </div>
          {hasYt &&
            (ytMissing ? (
              <div className="flex items-center gap-3 rounded-[14px] border border-amber/30 bg-amber/10 px-4 py-3 text-[13px] text-amber">
                <Icon name="warning" size={18} className="shrink-0" />
                <span className="flex-1">YouTube needs a title. Claude suggests: &quot;{short.title.split(":")[0]} mistake (fix in 40s)&quot;.</span>
                <Button size="sm" onClick={() => setYtTitle(`${short.title.split(":")[0]} mistake (fix in 40s)`.slice(0, 70))}>Use it</Button>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-[14px] border border-green/30 bg-green/10 px-4 py-3 text-[13px]">
                <Icon name="check" size={18} className="shrink-0 text-green" />
                <span className="flex-1">YouTube title: {ytTitle}</span>
                <button className="text-xs text-t2 hover:text-t1" onClick={() => setYtTitle("")}>Change</button>
              </div>
            ))}
        </Card>

        <Card className="gap-3.5 lg:col-span-2 2xl:col-span-1">
          <b className="text-base">Publish to</b>
          <div className="flex h-11 items-center gap-2.5 rounded-xl bg-s2 px-3.5 text-[13px]">
            <span className="grid size-[22px] place-items-center rounded-md bg-blue text-[11px] font-bold text-white">{workspace.slice(0, 1)}</span>
            <span className="flex-1">{workspace}</span>
          </div>
          <ul className="flex flex-col gap-2.5">
            {accounts.map((a) => (
              <li key={a.id}>
                <label className="flex cursor-pointer items-center gap-2.5">
                  <Checkbox label={a.handle ?? "Account"} checked={chosen.includes(a.id)} onChange={(on) => setSelected(on ? [...chosen, a.id] : chosen.filter((x) => x !== a.id))} />
                  <PlatformLogos platforms={[a.platform]} size={22} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <b className="truncate text-[13px]">{a.handle}</b>
                    <span className={cn("text-xs", a.status === "Expired" ? "text-red" : "text-t3")}>
                      {a.status === "Expired" ? "Sign-in expired" : `${Intl.NumberFormat("en-US", { notation: "compact" }).format(a.followers)} followers`}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <hr className="border-line" />
          <span className="text-[13px] text-t2">When</span>
          <Segmented
            label="When"
            value={when}
            onChange={setWhen}
            options={[
              { value: "now", label: "Now" },
              { value: "schedule", label: "Schedule" },
              { value: "queue", label: "Add to queue" },
            ]}
          />
          {when === "schedule" && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <Labeled label="Date" id="c-date">
                  <Select id="c-date" variant="field" label="Date" value={day} onChange={setDay} options={days.map((d) => ({ value: format(d, "yyyy-MM-dd"), label: format(d, "EEE, MMM d") }))} />
                </Labeled>
                <Labeled label="Time" id="c-time">
                  <Select id="c-time" variant="field" label="Time" value={time} onChange={setTime} options={TIMES.map((t) => ({ value: t, label: `${t} WIB` }))} />
                </Labeled>
              </div>
              <span className="text-xs text-t3">Best times for this audience</span>
              <div className="flex flex-wrap gap-1.5">
                {BEST.map(([t, plus]) => {
                  const d = format(addDays(new Date(), plus), "yyyy-MM-dd");
                  const on = time === t && day === d;
                  return (
                    <button key={t + plus} aria-pressed={on} onClick={() => { setTime(t); setDay(d); }} className={cn("rounded-full px-3 py-1.5 text-xs", on ? "bg-blue text-white" : "bg-s2 text-t2 hover:bg-s3")}>
                      {plus > 1 ? `${format(addDays(new Date(), plus), "EEE")} ` : ""}{t}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {when === "queue" && <span className="text-[13px] text-t2">Goes into the next free best slot: tomorrow at 19:00.</span>}
          {when === "now" && <span className="text-[13px] text-t2">Posts as soon as you approve.</span>}
          <div className="flex items-center gap-3 rounded-[14px] bg-s2 p-3">
            <PlatformLogos platforms={["GoogleCalendar"]} size={22} />
            <span className="flex flex-1 flex-col">
              <b className="text-[13px]">Add to Google Calendar</b>
              <span className="text-xs text-t3">Bia content calendar</span>
            </span>
            <Toggle label="Add to Google Calendar" checked={Boolean(prefs.data?.gcalCreate)} onChange={(v) => updatePrefs.mutate({ gcalCreate: v }, { onError: (e) => toast.error(e.message) })} />
          </div>
          <ul className="flex flex-col gap-2 rounded-[14px] bg-s2 p-3.5" aria-label="Before it goes out">
            <b className="text-[13px]">Before it goes out</b>
            {checks.map(([t, ok]) => (
              <li key={t} className={cn("flex items-center gap-2 text-[13px]", ok ? "text-t2" : "text-amber")}>
                <Icon name={ok ? "check" : "warning"} size={15} className={ok ? "text-green" : "text-amber"} />
                {t}
              </li>
            ))}
          </ul>
          <Button variant="primary" icon="calendar" disabled={!ready || create.isPending} onClick={submit}>
            {create.isPending ? "Processing..." : when === "now" ? `Post ${n} now` : when === "queue" ? `Queue ${n} post${n === 1 ? "" : "s"}` : `Schedule ${n} post${n === 1 ? "" : "s"}`}
          </Button>
          <span className="text-center text-xs text-t3">Simulated: nothing is posted to real accounts.</span>
        </Card>
      </div>
    </>
  );
}

const fieldInput = "h-11 w-full rounded-xl bg-s2 px-3.5 text-sm outline-none placeholder:text-t3 focus-visible:ring-2 focus-visible:ring-blue2";

function Labeled({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] text-t2">
        {label}
      </label>
      {children}
    </div>
  );
}
