// The demo video's own entry point, so the nightly Reel (src/index.ts) is never touched.
//   npx remotion render src/demo/index.ts Demo out/demo.mp4 --props=public/demo/props.json
import { registerRoot } from "remotion";
import { DemoRoot } from "./Root";

registerRoot(DemoRoot);
