"use client";

import { addDays, format } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useAttachVideo, useShortVideo } from "@/lib/api/connect";
import { useCreatePosts, useSuggestCaption } from "@/lib/api/hooks";
import { useAssets, useIntegrations } from "@/lib/api/resources";
import type { Platform } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Segmented } from "@/components/tabs/segmented";
import { Toggle } from "@/components/toggle/toggle";
import { Card } from "@/components/card/card";
import { PageHead } from "@/components/layout/page-head";
import { Select } from "@/components/select/select";
import { AiModelSelect, useAiChoice } from "@/components/ai/ai-model-select";
import { Checkbox } from "@/components/checkbox/checkbox";
import type { AccountLite, Captions, ShortLite, When } from "@/modules/Composer/@types/type";
import { LIMIT } from "@/modules/Composer/utils/constant";
import { Labeled } from "@/modules/Composer/components/labeled";
import { TextInput, TextArea } from "@/components/input/text-input";

/** The finished video that will be posted. Rendered shots are not available yet, so it is an uploaded file. */
function FinalVideo({ shortId }: { shortId: string }) {
  const video = useShortVideo(shortId);
  const assets = useAssets();
  const { attach, detach } = useAttachVideo(shortId);
  const [pick, setPick] = useState("");
  const files = (assets.data?.data ?? []).filter((a) => a.kind === "Video");
  const v = video.data;
  return (
    <Card>
      <b className="text-base">Final video</b>
      {video.isPending && <span className="text-[13px] text-t3">Loading...</span>}
      {video.error && <span className="text-[13px] text-red">{video.error.message}</span>}
      {v?.url ? (
        <>
          <video
            src={v.url}
            controls
            preload="metadata"
            className="aspect-[9/16] max-h-[420px] w-full rounded-[18px] bg-black object-contain"
          />
          <span className="truncate text-[13px] text-t2">{v.name}</span>
          <Button
            icon="close"
            disabled={detach.isPending}
            onClick={() => detach.mutate(undefined, { onError: (e) => toast.error(e.message) })}
          >
            Remove video
          </Button>
        </>
      ) : (
        !video.isPending && (
          <>
            <span className="text-[13px] text-t2">
              Pick the finished video to post. Upload it in Assets first if it is not there.
            </span>
            {files.length > 0 ? (
              <>
                <Select
                  label="Video file"
                  variant="field"
                  value={pick}
                  placeholder="Choose a video"
                  onChange={setPick}
                  options={files.map((f) => ({ value: f.id, label: f.name }))}
                />
                <Button
                  variant="primary"
                  icon="check"
                  disabled={!pick || attach.isPending}
                  onClick={() =>
                    attach.mutate(pick, {
                      onSuccess: () => toast.success("Video attached."),
                      onError: (e) => toast.error(e.message),
                    })
                  }
                >
                  Use this video
                </Button>
              </>
            ) : (
              <Link
                href="/assets"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-s2 text-sm font-medium hover:bg-s3"
              >
                <Icon
                  name="upload"
                  size={16}
                />
                Upload a video in Assets
              </Link>
            )}
          </>
        )
      )}
    </Card>
  );
}

export function ComposerForm({
  short,
  candidates,
  accounts,
  onPickShort,
}: {
  short: ShortLite;
  candidates: ShortLite[];
  accounts: AccountLite[];
  onPickShort: (id: string) => void;
}) {
  const router = useRouter();
  const create = useCreatePosts();
  const suggest = useSuggestCaption();
  const video = useShortVideo(short.id);
  const integrations = useIntegrations().data?.data;
  const calendar = integrations?.find((i) => i.id === "googlecalendar");

  const [selected, setSelected] = useState<string[] | null>(null);
  const [active, setActive] = useState<Platform | null>(null);
  const [same, setSame] = useState(false);
  const [captions, setCaptions] = useState<Captions>({});
  const [ytTitle, setYtTitle] = useState("");
  const [labelAi, setLabelAi] = useState(true);
  const [when, setWhen] = useState<When>("schedule");
  const [day, setDay] = useState(() => format(addDays(new Date(), 1), "yyyy-MM-dd"));
  const [time, setTime] = useState("19:00");

  const chosen = selected ?? accounts.filter((a) => a.status === "Connected").map((a) => a.id);
  const chosenAccs = accounts.filter((a) => chosen.includes(a.id));
  const platforms = chosenAccs.map((a) => a.platform);
  const allPlatforms = accounts.map((a) => a.platform);
  const current =
    active && allPlatforms.includes(active) ? active : (platforms[0] ?? allPlatforms[0]);
  const n = chosen.length;

  const captionFor = (p: Platform) => (same ? (captions.all ?? "") : (captions[p] ?? ""));
  const setCaption = (p: Platform, v: string) =>
    setCaptions((c) => (same ? { ...c, all: v } : { ...c, [p]: v }));

  const { ai } = useAiChoice();
  const ask = (p: Platform) =>
    suggest.mutate(
      { title: short.title, platform: p, series: short.series, ai },
      {
        onSuccess: (r) => setCaption(p, r.caption),
        onError: (e) => toast.error(e.message),
      },
    );

  const hasYt = platforms.includes("YouTube");
  const ytMissing = hasYt && !ytTitle.trim();
  const expired = chosenAccs.filter((a) => a.status === "Expired");
  const overLimit = platforms.filter(
    (p) => LIMIT[p] && captionFor(p).length > (LIMIT[p] ?? Infinity),
  );
  const hasVideo = !!video.data?.assetId;
  const checks: [string, boolean][] = [
    [hasVideo ? "Final video attached" : "Attach the final video", hasVideo],
    ...(hasYt
      ? ([[ytMissing ? "YouTube title missing" : "YouTube title set", !ytMissing]] as [
          string,
          boolean,
        ][])
      : []),
    ["Caption under each platform's limit", overLimit.length === 0],
    ...expired.map((a): [string, boolean] => [`${a.platform} needs a new sign-in`, false]),
  ];
  const ready = n > 0 && checks.every(([, ok]) => ok) && (when !== "schedule" || (!!day && !!time));

  const submit = () => {
    const caps = Object.fromEntries(platforms.map((p) => [p, captionFor(p)])) as Partial<
      Record<Platform, string>
    >;
    create.mutate(
      {
        shortId: short.id,
        accountIds: chosen,
        captions: caps,
        when,
        scheduledAt: when === "schedule" ? new Date(`${day}T${time}:00`).toISOString() : undefined,
        youtubeTitle: ytTitle,
        labelAi,
      },
      {
        onSuccess: () => {
          toast.success(
            when === "now"
              ? `${n} post${n === 1 ? "" : "s"} sent to the queue and going out now.`
              : `${n} post${n === 1 ? "" : "s"} scheduled.`,
          );
          router.push("/calendar");
        },
        onError: (e) => toast.error(e.message),
      },
    );
  };

  return (
    <>
      <PageHead
        title={`New post: ${short.title}`}
        subtitle={short.displayId}
        actions={
          <Select
            label="Short"
            prefix
            value={short.id}
            onChange={onPickShort}
            className="h-10 max-w-72 bg-s1"
            options={candidates.map((s) => ({
              value: s.id,
              label: `${s.displayId} · ${s.title}`,
            }))}
          />
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)] 2xl:grid-cols-[300px_minmax(0,1fr)_340px]">
        <FinalVideo
          key={short.id}
          shortId={short.id}
        />

        <Card className="gap-3.5">
          <div
            className="flex flex-wrap gap-1"
            role="tablist"
            aria-label="Platform"
          >
            {accounts.map((a) => {
              const on = chosen.includes(a.id);
              const warn =
                on && ((a.platform === "YouTube" && ytMissing) || a.status === "Expired");
              return (
                <button
                  key={a.id}
                  role="tab"
                  aria-selected={current === a.platform}
                  onClick={() => setActive(a.platform)}
                  className={cn(
                    "flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-blue2",
                    current === a.platform ? "bg-s3 text-t1" : "text-t2 hover:bg-s2",
                    !on && "opacity-50",
                  )}
                >
                  <PlatformLogos
                    platforms={[a.platform]}
                    size={16}
                  />
                  {a.platform}
                  {on && (
                    <i className={cn("size-1.5 rounded-full", warn ? "bg-amber" : "bg-green")} />
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-3 rounded-[14px] bg-s2 p-3 text-[13px] text-t2">
            <span className="flex-1">Use one caption for every platform.</span>
            <Toggle
              label="Same caption everywhere"
              checked={same}
              onChange={setSame}
            />
          </div>
          {current && (
            <>
              <div className="flex items-center text-[13px]">
                <label
                  htmlFor="caption"
                  className="flex-1 text-t2"
                >
                  Caption{same ? "" : ` · ${current}`}
                </label>
                <span className={cn(overLimit.includes(current) ? "text-red" : "text-t3")}>
                  {captionFor(current).length} / {LIMIT[current] ?? 2200}
                </span>
              </div>
              <div className="flex flex-col gap-2.5 rounded-xl bg-s2 p-3.5 focus-within:ring-1 focus-within:ring-blue2">
                <TextArea
                  id="caption"
                  rows={6}
                  value={captionFor(current)}
                  onChange={(e) => setCaption(current, e.target.value)}
                  placeholder="Write the caption, or let the AI draft it."
                />
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="w-64 max-w-full">
                  <AiModelSelect label="Caption model" />
                </div>
                <Button
                  size="sm"
                  icon="wand"
                  disabled={suggest.isPending}
                  onClick={() => ask(current)}
                >
                  {suggest.isPending ? "Writing..." : "Write the caption"}
                </Button>
              </div>
            </>
          )}
          {hasYt && (
            <Labeled
              label="YouTube title"
              id="c-yt"
            >
              <TextInput
                id="c-yt"
                value={ytTitle}
                maxLength={100}
                onChange={(e) => setYtTitle(e.target.value)}
                placeholder="Up to 100 characters"
              />
            </Labeled>
          )}
          <div className="flex items-center gap-3 rounded-[14px] bg-s2 p-3.5">
            <span className="flex flex-1 flex-col">
              <b className="text-[13px]">Label as AI-generated</b>
              <span className="text-xs text-t3">
                Sent to YouTube as synthetic media. Turn it off only if nothing was generated.
              </span>
            </span>
            <Toggle
              label="Label as AI-generated"
              checked={labelAi}
              onChange={setLabelAi}
            />
          </div>
        </Card>

        <Card className="gap-3.5 lg:col-span-2 2xl:col-span-1">
          <b className="text-base">Publish to</b>
          {accounts.length === 0 && (
            <span className="text-[13px] text-t2">
              No account is connected yet.{" "}
              <Link
                href="/integrations"
                className="text-blue2 underline"
              >
                Connect one
              </Link>
              .
            </span>
          )}
          <ul className="flex flex-col gap-2.5">
            {accounts.map((a) => (
              <li key={a.id}>
                <label className="flex cursor-pointer items-center gap-2.5">
                  <Checkbox
                    label={a.handle ?? "Account"}
                    checked={chosen.includes(a.id)}
                    onChange={(on) =>
                      setSelected(on ? [...chosen, a.id] : chosen.filter((x) => x !== a.id))
                    }
                  />
                  <PlatformLogos
                    platforms={[a.platform]}
                    size={22}
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <b className="truncate text-[13px]">{a.handle}</b>
                    <span
                      className={cn("text-xs", a.status === "Expired" ? "text-red" : "text-t3")}
                    >
                      {a.status === "Expired"
                        ? "Sign-in expired"
                        : `${Intl.NumberFormat("en-US", { notation: "compact" }).format(a.followers)} followers`}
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
              { value: "queue", label: "Next slot" },
            ]}
          />
          {when === "schedule" && (
            <div className="grid grid-cols-2 gap-2.5">
              <Labeled
                label="Date"
                id="c-date"
              >
                <TextInput
                  id="c-date"
                  type="date"
                  value={day}
                  min={format(new Date(), "yyyy-MM-dd")}
                  onChange={(e) => setDay(e.target.value)}
                />
              </Labeled>
              <Labeled
                label={`Time (${Intl.DateTimeFormat().resolvedOptions().timeZone})`}
                id="c-time"
              >
                <TextInput
                  id="c-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </Labeled>
            </div>
          )}
          {when === "queue" && (
            <span className="text-[13px] text-t2">
              Goes out at the next posting time set for this workspace.
            </span>
          )}
          {when === "now" && (
            <span className="text-[13px] text-t2">Goes out within a few seconds.</span>
          )}
          <div className="flex items-center gap-3 rounded-[14px] bg-s2 p-3">
            <PlatformLogos
              platforms={["GoogleCalendar"]}
              size={22}
            />
            <span className="flex flex-1 flex-col">
              <b className="text-[13px]">Google Calendar</b>
              <span className="text-xs text-t3">
                {calendar?.enabled
                  ? "Scheduled posts are added to your calendar."
                  : "Not connected."}
              </span>
            </span>
            {!calendar?.enabled && (
              <Link
                href="/integrations/googlecalendar"
                className="text-xs text-blue2 underline"
              >
                Connect
              </Link>
            )}
          </div>
          <ul
            className="flex flex-col gap-2 rounded-[14px] bg-s2 p-3.5"
            aria-label="Before it goes out"
          >
            <b className="text-[13px]">Before it goes out</b>
            {checks.map(([t, ok]) => (
              <li
                key={t}
                className={cn("flex items-center gap-2 text-[13px]", ok ? "text-t2" : "text-amber")}
              >
                <Icon
                  name={ok ? "check" : "warning"}
                  size={15}
                  className={ok ? "text-green" : "text-amber"}
                />
                {t}
              </li>
            ))}
          </ul>
          <Button
            variant="primary"
            icon="calendar"
            disabled={!ready || create.isPending}
            onClick={submit}
          >
            {create.isPending
              ? "Processing..."
              : when === "now"
                ? `Post ${n} now`
                : when === "queue"
                  ? `Queue ${n} post${n === 1 ? "" : "s"}`
                  : `Schedule ${n} post${n === 1 ? "" : "s"}`}
          </Button>
        </Card>
      </div>
    </>
  );
}
