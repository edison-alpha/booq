import { Composition } from "remotion";
import { Main, type Panel } from "./Main";

const FPS = 30;
const total = (panels: Panel[]) => Math.max(1, panels.reduce((n, p) => n + p.frames, 0));

export const Root = () => (
  <Composition
    id="Main"
    component={Main}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={1}
    defaultProps={{ panels: [] as Panel[] }}
    calculateMetadata={({ props }) => ({ durationInFrames: total(props.panels) })}
  />
);
