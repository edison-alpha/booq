import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";

export type Panel = {
  id: string;
  image: string | null;
  text: string;
  frames: number;
  motion: "zoom_in" | "zoom_out" | "pan_left" | "pan_right" | "pan_up" | "static";
  transition: "fade" | "cut";
  textPosition: "top" | "center" | "bottom";
  accent: string;
};

const place = { top: "12%", center: "42%", bottom: "70%" } as const;

/** One storyboard panel: the picture with its camera move, the text, and a fade at both ends unless it is a hard cut. */
const Shot = ({ p }: { p: Panel }) => {
  const f = useCurrentFrame();
  const t = f / Math.max(1, p.frames);
  const scale = p.motion === "zoom_in" ? 1 + 0.2 * t : p.motion === "zoom_out" ? 1.2 - 0.2 * t : p.motion === "static" ? 1 : 1.15;
  const dx = p.motion === "pan_left" ? (0.5 - t) * 8 : p.motion === "pan_right" ? (t - 0.5) * 8 : 0;
  const dy = p.motion === "pan_up" ? (0.5 - t) * 8 : 0;
  const fade = p.transition === "fade" ? interpolate(f, [0, 9, p.frames - 9, p.frames], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  const text = interpolate(f, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ backgroundColor: p.accent, opacity: fade }}>
      {p.image && (
        <Img
          src={staticFile(p.image)}
          style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${scale}) translate(${dx}%, ${dy}%)` }}
        />
      )}
      {p.text && (
        <div
          style={{
            position: "absolute",
            left: 60,
            right: 60,
            top: place[p.textPosition],
            textAlign: "center",
            color: "white",
            fontFamily: "sans-serif",
            fontWeight: 800,
            fontSize: 68,
            lineHeight: 1.25,
            padding: "24px 28px",
            background: "rgba(0,0,0,0.45)",
            borderRadius: 18,
            opacity: text,
          }}
        >
          {p.text}
        </div>
      )}
    </AbsoluteFill>
  );
};

export const Main = ({ panels }: { panels: Panel[] }) => {
  let from = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      {panels.map((p) => {
        const start = from;
        from += p.frames;
        return (
          <Sequence key={p.id} from={start} durationInFrames={p.frames}>
            <Shot p={p} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
