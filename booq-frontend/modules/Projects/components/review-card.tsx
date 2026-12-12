import type { VideoReview } from "@/lib/api/types";
import { Chip } from "@/components/badge/chip";

const SEVERITY = { high: "red", medium: "amber", low: "gray" } as const;

/** What booq's AI found wrong with a video, worst first, with the fix for each. */
export function ReviewCard({ review }: { review: VideoReview }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-s2 p-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <b className="text-[15px]">{review.score} / 100</b>
        <Chip tone={review.verdict === "ready" ? "green" : "amber"}>
          {review.verdict === "ready" ? "Ready" : "Needs changes"}
        </Chip>
        <span className="text-xs text-t3">
          {review.measured.seconds}s, {review.measured.width}x{review.measured.height},{" "}
          {review.measured.hasAudio ? "with audio" : "no audio"}
        </span>
      </div>
      <p className="text-[13px] text-t2">{review.summary}</p>
      {review.issues.length === 0 ? (
        <p className="text-[13px] text-t3">No problems found in the frames and measurements.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {review.issues.map((i, n) => (
            <li
              key={n}
              className="flex flex-col gap-0.5 border-t border-white/5 pt-2.5 first:border-t-0 first:pt-0"
            >
              <span className="flex flex-wrap items-center gap-1.5 text-xs">
                <Chip tone={SEVERITY[i.severity]}>{i.severity}</Chip>
                <span className="font-semibold capitalize">{i.area}</span>
                {i.atSec !== null && <span className="text-t3">at {i.atSec}s</span>}
              </span>
              <span className="text-[13px]">{i.problem}</span>
              <span className="text-[13px] text-t2">Fix: {i.fix}</span>
            </li>
          ))}
        </ul>
      )}
      {review.strengths.length > 0 && (
        <p className="text-xs text-t3">Works well: {review.strengths.join("; ")}.</p>
      )}
      <details className="text-xs text-t3">
        <summary className="cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-blue2">
          Brief for the next version
        </summary>
        <p className="mt-1.5 whitespace-pre-wrap text-[13px] text-t2">{review.revisionBrief}</p>
      </details>
    </div>
  );
}
