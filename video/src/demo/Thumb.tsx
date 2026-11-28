// Three thumbnail options for the demo video (1280x720 stills). Static, flat Bauhaus: ink outlines,
// hard offset shadows, primary shapes. Text stays 64px from every edge; the bottom-right 200x80 stays empty
// (video sites put a duration badge there) and no headline sits dead center (the play button lives there).
import React from "react";
import { AbsoluteFill } from "remotion";
import { IdBlock } from "../IdBlock";
import { black, C, geo } from "./theme";

const M = 64;
const W = 1280;
const H = 720;

// A hard offset shadow (no blur) that follows the shape of whatever it wraps.
const Shadowed: React.FC<{ offset: number; color?: string; children: React.ReactNode }> = ({ offset, color = C.ink, children }) => (
  <div style={{ display: "flex", filter: `drop-shadow(${offset}px ${offset}px 0 ${color})` }}>{children}</div>
);

const Layer: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>{children}</svg>
);

/* ───────────────────────── A: poster ───────────────────────── */

export const ThumbA: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: C.paper, overflow: "hidden" }}>
    <Layer>
      <g stroke={C.ink} strokeWidth={8} strokeLinejoin="miter">
        <circle cx={1150} cy={30} r={230} fill={C.red} />
        <rect x={1110} y={300} width={300} height={300} fill={C.blue} />
        <polygon points="1010,440 1290,780 730,780" fill={C.yellow} />
      </g>
    </Layer>
    <div style={{ position: "absolute", left: 715, top: 0, width: 520, height: H, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Shadowed offset={14}><IdBlock size={118} /></Shadowed>
    </div>
    <div style={{ position: "absolute", left: M, top: 108, fontFamily: black, fontSize: 100, lineHeight: 0.96, color: C.ink, textTransform: "uppercase" }}>
      <div>This radio</div>
      <div>station</div>
      <div>has <span style={{ color: C.red }}>one</span></div>
      <div>listener.</div>
    </div>
    <div style={{ position: "absolute", left: M, top: 516, display: "flex", alignItems: "center", gap: 18 }}>
      <div style={{ width: 22, height: 22, background: C.red, border: `4px solid ${C.ink}`, boxSizing: "content-box" }} />
      <div style={{ fontFamily: geo, fontWeight: 700, fontSize: 38, letterSpacing: "0.04em", color: C.ink2 }}>run by AI agents on a Fly.io Sprite</div>
    </div>
  </AbsoluteFill>
);

/* ───────────────────────── B: dark, tuning dial ───────────────────────── */

const DIAL = { cx: 905, cy: 624, R: 300, sweep: 78 } as const;
const polar = (r: number, deg: number) => ({
  x: DIAL.cx + r * Math.sin((deg * Math.PI) / 180),
  y: DIAL.cy - r * Math.cos((deg * Math.PI) / 180),
});
// the dial reads 0 to 2; value 1.0 is straight up
const ang = (v: number) => (v - 1) * DIAL.sweep;
const TICKS = Array.from({ length: 21 }, (_, i) => ({ v: i / 10, major: i % 5 === 0, home: i === 10 }));

const Dial: React.FC = () => {
  const { cx, cy, R } = DIAL;
  const needle = polar(128, 0);
  return (
    <Layer>
      <path d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy} Z`} fill={C.blue} stroke={C.white} strokeWidth={7} strokeLinejoin="round" />
      {TICKS.map(({ v, major, home }) => {
        const a = polar(R - 18, ang(v));
        const b = polar(R - (major ? 62 : 46), ang(v));
        return <line key={v} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={home ? C.yellow : C.white} strokeWidth={home ? 12 : major ? 8 : 4} strokeLinecap="butt" />;
      })}
      {TICKS.filter((t) => t.major && !t.home).map(({ v }) => {
        const p = polar(R - 112, ang(v));
        return <text key={v} x={p.x} y={p.y + 12} textAnchor="middle" fontFamily={black} fontSize={34} fill={C.white}>{v === 0 ? "0" : v === 2 ? "2.0" : v.toFixed(1)}</text>;
      })}
      <text x={cx} y={cy - 160} textAnchor="middle" fontFamily={black} fontSize={84} fill={C.yellow}>1.0</text>
      <line x1={cx} y1={cy} x2={needle.x} y2={needle.y} stroke={C.yellow} strokeWidth={13} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={30} fill={C.red} stroke={C.white} strokeWidth={7} />
      <rect x={cx - R - 3} y={cy} width={2 * R + 6} height={16} fill={C.white} />
    </Layer>
  );
};

export const ThumbB: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: C.dark, overflow: "hidden" }}>
    <Dial />
    <div style={{ position: "absolute", left: M, top: 60, fontFamily: black, fontSize: 112, lineHeight: 1, textTransform: "uppercase" }}>
      <div style={{ color: C.white }}>One station.</div>
      <div style={{ color: C.yellow }}>One listener.</div>
    </div>
    <div style={{ position: "absolute", left: M, top: 408 }}>
      <IdBlock size={50} />
    </div>
    <div style={{ position: "absolute", left: M, top: 566, background: C.yellow, color: C.ink, border: `4px solid ${C.white}`, boxShadow: `8px 8px 0 ${C.red}`, padding: "10px 24px", fontFamily: geo, fontWeight: 800, fontSize: 38, letterSpacing: "0.04em" }}>
      AI agents run it
    </div>
  </AbsoluteFill>
);

/* ───────────────────────── C: number-led ───────────────────────── */

export const ThumbC: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: C.paper, overflow: "hidden" }}>
    <Layer>
      <circle cx={1040} cy={372} r={300} fill={C.yellow} stroke={C.ink} strokeWidth={8} />
    </Layer>
    <div style={{ position: "absolute", left: 710, top: -24, fontFamily: black, fontSize: 800, lineHeight: 1, color: C.red, textShadow: `16px 16px 0 ${C.ink}` }}>1</div>
    <div style={{ position: "absolute", left: M, top: 84, fontFamily: black, fontSize: 104, lineHeight: 1, color: C.ink, textTransform: "uppercase" }}>Audience:</div>
    <div style={{ position: "absolute", left: M, top: 232, fontFamily: geo, fontWeight: 800, fontSize: 46, lineHeight: 1.12, color: C.ink }}>
      <div>A radio station</div>
      <div>run by AI agents</div>
    </div>
    <div style={{ position: "absolute", left: M, top: 430 }}>
      <Shadowed offset={10}><IdBlock size={66} /></Shadowed>
    </div>
  </AbsoluteFill>
);
