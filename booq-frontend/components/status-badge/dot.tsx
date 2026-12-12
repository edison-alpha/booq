import type { Tone } from "@/components/@types/type";
import { toneStyle } from "@/components/utils/tone";

export function Dot({ tone = "gray" }: { tone?: Tone }) {
  return (
    <i
      style={toneStyle(tone)}
      className="inline-block size-2 shrink-0 rounded-full bg-(--c)"
    />
  );
}
