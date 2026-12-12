"use client";

import { C, SERIES_COLOR } from "@/lib/pipeline-meta";
import { Chip } from "@/components/badge/chip";

export function SeriesChip({ series }: { series: string | null }) {
  return series ? <Chip color={SERIES_COLOR[series] ?? C.gray}>{series}</Chip> : null;
}
