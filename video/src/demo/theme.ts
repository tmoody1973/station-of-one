// The demo video's look: the site's own tokens (templates/_bauhaus.css), so the video and the pages read as one thing.
import { Easing } from "remotion";
import { loadFont as loadBlack } from "@remotion/google-fonts/ArchivoBlack";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadJost } from "@remotion/google-fonts/Jost";

export const C = {
  paper: "#ece4cf", card: "#f6f1e3", ink: "#111111", ink2: "#3b3833", muted: "#5f584d",
  red: "#d62d20", redText: "#b3241a", yellow: "#f4c20d", blue: "#1d4e9e", dark: "#111214", white: "#f6f1e3",
} as const;

export const geo = loadJost("normal", { weights: ["400", "500", "700", "800"], subsets: ["latin"] }).fontFamily;
export const mono = loadMono("normal", { weights: ["500"], subsets: ["latin"] }).fontFamily;
export const black = loadBlack("normal", { weights: ["400"], subsets: ["latin"] }).fontFamily;

export const FPS = 30;
export const W = 1920;
export const H = 1080;
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const OUT = Easing.bezier(0.16, 1, 0.3, 1);
export const sec = (s: number) => Math.round(s * FPS);
