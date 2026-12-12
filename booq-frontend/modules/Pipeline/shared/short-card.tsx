"use client";

import Link from "next/link";
import { useDraggable } from "@dnd-kit/core";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { type Job, type Short } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { C } from "@/lib/pipeline-meta";
import { Icon } from "@/components/icon/icon";
import { PlatformLogos } from "@/components/icon/platform-logos";
import { Chip } from "@/components/badge/chip";
import { openOnClick } from "@/lib/row-nav";
import { SHOW_IMG } from "@/modules/Pipeline/utils/constant";
import { dueText } from "@/modules/Pipeline/utils/helpers";
import { SeriesChip } from "@/modules/Pipeline/components/series-chip";
import { RowMenu } from "@/modules/Pipeline/shared/row-menu";
import { Cover } from "@/modules/Pipeline/components/cover";
import { CardBody } from "@/modules/Pipeline/components/card-body";
import { Owners } from "@/modules/Pipeline/shared/owners";

export function ShortCard({
  short,
  job,
  overlay,
  draggable = true,
}: {
  short: Short;
  job?: Job;
  overlay?: boolean;
  draggable?: boolean;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: short.id,
    disabled: !draggable || overlay,
  });
  const showImg =
    SHOW_IMG.includes(short.stage) || (short.stage === "Scheduled" && short.id === "S-119");
  const due = dueText(short);
  const router = useRouter();
  return (
    <motion.article
      layout={!overlay}
      ref={overlay ? undefined : setNodeRef}
      {...(overlay || !draggable ? {} : { ...attributes, ...listeners })}
      onClick={overlay ? undefined : openOnClick(() => router.push(`/shorts/${short.id}`))}
      className={cn(
        "flex min-w-0 cursor-pointer touch-none flex-col gap-2.5 rounded-[14px] bg-s2 p-3 hover:bg-s3 outline-none focus-visible:ring-2 focus-visible:ring-blue2",
        draggable && "cursor-grab",
        isDragging && "opacity-40",
        overlay && "cursor-grabbing shadow-pop",
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <SeriesChip series={short.series} />
        {short.tag && <Chip color={short.tag === "Agent idea" ? C.blue : C.gray}>{short.tag}</Chip>}
        {short.currentJobId && short.stage === "Producing" && (
          <span
            className="min-w-0 max-w-[96px] truncate"
            title={job?.displayId ?? short.currentJobId}
          >
            <Chip>{job?.displayId ?? "Job"}</Chip>
          </span>
        )}
        <span className="flex-1" />
        {!overlay && <RowMenu s={short} />}
      </div>
      {showImg && (
        <Cover
          s={short}
          play={short.stage !== "Needs revision" && short.stage !== "Ready to post"}
          duration={short.stage === "Published" ? short.duration : null}
        />
      )}
      {overlay ? (
        <b className="text-[13px] leading-snug">{short.title}</b>
      ) : (
        <Link
          href={`/shorts/${short.id}`}
          className="block min-w-0 truncate rounded text-[13px] font-bold leading-snug outline-none hover:underline focus-visible:ring-2 focus-visible:ring-blue2"
        >
          {short.title}
        </Link>
      )}
      <CardBody
        s={short}
        job={job}
      />
      <div className="flex items-center gap-2 text-xs text-t3">
        <PlatformLogos platforms={short.platforms} />
        <span className="flex-1" />
        {short.stage !== "Scheduled" && short.stage !== "Published" && (
          <span
            className={cn(
              "inline-flex items-center gap-1",
              due.startsWith("Overdue") && "text-red",
            )}
          >
            <Icon
              name="clock"
              size={12}
            />
            {due}
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <Icon
            name="message"
            size={12}
          />
          {short.commentCount}
        </span>
        <Owners owners={short.owners} />
      </div>
    </motion.article>
  );
}
