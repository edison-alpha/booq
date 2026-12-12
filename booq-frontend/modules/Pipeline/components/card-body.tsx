"use client";

import { format, isToday } from "date-fns";
import { useRouter } from "next/navigation";
import { type Job, type Short } from "@/lib/api/types";
import { C, MODEL_LABEL } from "@/lib/pipeline-meta";
import { useUi } from "@/lib/stores/ui-store";
import { Button } from "@/components/button/button";
import { Icon } from "@/components/icon/icon";
import { Logo } from "@/components/icon/logo";
import { ProgressBar } from "@/components/progress/progress-bar";
import { compact } from "@/modules/Pipeline/utils/helpers";

export function CardBody({ s, job }: { s: Short; job?: Job }) {
  const open = useUi((u) => u.openModal);
  const router = useRouter();
  const note = s.notes && (
    <span className="line-clamp-2 break-words text-xs text-t3">{s.notes}</span>
  );
  switch (s.stage) {
    case "Ideas":
      return <>{note}</>;
    case "Scripting":
      return (
        <>
          {note}
          {s.draftProgress != null && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 text-xs">
                <Logo
                  name={s.model === "GPT-5" ? "OpenAI" : (s.model ?? "Claude")}
                  size={14}
                />
                <span className="flex-1 text-t3">
                  {s.model ? (MODEL_LABEL[s.model] ?? s.model) : "Claude"}
                </span>
                <span className="text-t3">{Math.round(s.draftProgress * 100)}%</span>
              </div>
              <ProgressBar
                value={s.draftProgress}
                height={3}
              />
            </div>
          )}
        </>
      );
    case "Producing":
      return job ? (
        <>
          <span className="truncate text-xs text-t3">{job.currentStep}</span>
          <div className="flex flex-col gap-1.5">
            <div className="flex text-xs">
              <span className="flex-1 text-t3">Job progress</span>
              <span>{Math.round(job.progress * 100)}%</span>
            </div>
            <ProgressBar
              value={job.progress}
              color={job.status === "failed" ? C.red : C.blue}
              height={3}
            />
          </div>
        </>
      ) : null;
    case "Needs revision":
      return (
        <>
          {note}
          <span className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-amber/15 px-2 py-1 text-xs text-amber">
            <Icon
              name="undo"
              size={13}
            />
            Revision: {s.revisionNote ?? "requested"}
          </span>
        </>
      );
    case "Ready to post":
      return (
        <>
          {note}
          <div
            className="flex gap-1.5"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <Button
              size="sm"
              variant="primary"
              icon="check"
              onClick={() => router.push(`/composer?short=${s.id}`)}
            >
              Approve
            </Button>
            <Button
              size="sm"
              variant="quiet"
              onClick={() => router.push(`/shorts/${s.id}`)}
            >
              Review
            </Button>
          </div>
        </>
      );
    case "Scheduled":
      return (
        <div className="flex items-center gap-1.5 text-xs">
          <Icon
            name="calendar"
            size={13}
            className="text-blue2"
          />
          <span className="flex-1">
            {s.scheduledAt
              ? `${isToday(new Date(s.scheduledAt)) ? "Today" : format(new Date(s.scheduledAt), "MMM d")} · ${s.time ?? format(new Date(s.scheduledAt), "HH:mm")}`
              : ""}
          </span>
          <span className="flex items-center gap-1 text-t3">
            <Logo
              name="GoogleCalendar"
              size={12}
            />
            Synced
          </span>
        </div>
      );
    case "Published":
      return (
        <div className="flex items-center text-xs">
          <span className="flex flex-1 items-center gap-1.5">
            <Icon
              name="eye"
              size={13}
            />
            {compact(s.views ?? 0)} views
          </span>
          <span style={{ color: (s.engagement ?? 0) > 5 ? C.green : C.red }}>
            {s.engagement ?? 0}% engagement
          </span>
        </div>
      );
  }
  void open;
}
