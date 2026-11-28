import { Composition, Folder, Still } from "remotion";
import type { DemoProps } from "./data";
import { plan } from "./data";
import { Demo } from "./Demo";
import { Diagram, diagramDefaults } from "./scenes/Diagram";
import { ThumbA, ThumbB, ThumbC } from "./Thumb";
import { FPS, H, W } from "./theme";

// Real renders pass public/demo/props.json (built by spikes/demo_assets.py) with --props; the Studio shows nothing without it.
const empty = { voice: "", vo: {}, clips: {}, shots: {}, facts: {}, bed: null } as unknown as DemoProps;

export const DemoRoot = () => (
  <>
    <Composition id="Demo" component={Demo} fps={FPS} width={W} height={H} durationInFrames={FPS * 180} defaultProps={empty}
                 calculateMetadata={({ props }) => ({ durationInFrames: props.vo.open ? plan(props).total : FPS * 10 })} />
    <Folder name="Scenes">
      <Composition id="Diagram" component={Diagram} fps={FPS} width={W} height={H} durationInFrames={900} defaultProps={diagramDefaults} />
    </Folder>
    <Folder name="Thumbnails">
      <Still id="ThumbA" component={ThumbA} width={1280} height={720} />
      <Still id="ThumbB" component={ThumbB} width={1280} height={720} />
      <Still id="ThumbC" component={ThumbC} width={1280} height={720} />
    </Folder>
  </>
);
