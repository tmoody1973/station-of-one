// The demo video: scenes in order, the chapter strip, captions, wipes at the cuts, and the sound mix.
import { useMemo } from "react";
import { Audio } from "@remotion/media";
import { AbsoluteFill, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import type { DemoProps, Plan } from "./data";
import { plan } from "./data";
import { CaptionBar, Strip, Wipe } from "./kit";
import { EndCard, Music, SpriteScene, Table } from "./scenes/Closing";
import { ColdOpen, Hour, News } from "./scenes/Opening";
import type { SceneProps } from "./scenes/Opening";
import { C, clamp } from "./theme";
import { ThumbA } from "./Thumb";

const Open: React.FC<SceneProps> = (x) => <ColdOpen {...x} poster={ThumbA} />;  // frame 0 is the thumbnail
const SCENES: [string, React.FC<SceneProps>][] = [["open", Open], ["news", News], ["hour", Hour], ["sprite", SpriteScene], ["music", Music], ["table", Table], ["end", EndCard]];
const WIPE = [C.red, C.yellow, C.blue, C.red, C.yellow, C.blue];

/** The bed sits low under the narrator, lower under the station's own audio, and comes up in the gaps. */
const bedVolume = (pl: Plan, frame: number) => {
  let v = 0.2;
  for (const c of pl.cues) {
    if (c.kind === "sting") continue;
    const duck = c.kind === "vo" ? 0.075 : 0.03;
    v = Math.min(v, interpolate(frame, [c.from - 10, c.from, c.from + c.frames, c.from + c.frames + 12], [0.2, duck, duck, 0.2], clamp));
  }
  return v * interpolate(frame, [0, 20, pl.total - 45, pl.total - 1], [0, 1, 1, 0], clamp);
};

export const Demo: React.FC<DemoProps> = (p) => {
  const frame = useCurrentFrame();
  const pl = useMemo(() => plan(p), [p]);
  return (
    <AbsoluteFill style={{ backgroundColor: C.paper }}>
      {SCENES.map(([name, Scene]) => (
        <Sequence key={name} name={name} from={pl.scenes[name].from} durationInFrames={pl.scenes[name].frames}>
          <Scene p={p} sp={pl.scenes[name]} />
        </Sequence>
      ))}
      <Strip plan={pl} frame={frame} />
      <CaptionBar cues={pl.cues} frame={frame} />
      {SCENES.slice(1).map(([name], i) => <Wipe key={name} frame={frame} at={pl.scenes[name].from} color={WIPE[i]} from={i % 2 ? "right" : "left"} />)}
      {pl.cues.map((c) => (
        <Sequence key={c.id} name={c.id} from={c.from} durationInFrames={c.frames} layout="none">
          <Audio src={staticFile(c.clip.src)} trimBefore={c.trimBefore} volume={c.kind === "sting" ? 0.6 : 1} />
        </Sequence>
      ))}
      {p.bed ? <Audio src={staticFile(p.bed)} loop volume={bedVolume(pl, frame)} /> : null}
    </AbsoluteFill>
  );
};
