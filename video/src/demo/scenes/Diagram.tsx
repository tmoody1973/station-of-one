import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { C, W, black, clamp, geo, mono, OUT } from "../theme";

export type DiagramProps = {
  // Frame (inside this scene) at which the narrator names each thing; the diagram lights it then.
  cues: { wake: number; apify: number; pinecone: number; jev: number; ollama: number; gemini: number; tigris: number; box: number;
          keys: number; never: number };
  postsRead: number;  // real counts for the hour shown
  aired: number;
  probs?: number[];   // Jev's real scores for the stories that aired, 0 to 1
};

export const diagramDefaults: DiagramProps = {
  cues: { wake: 15, apify: 90, pinecone: 150, jev: 225, ollama: 330, gemini: 375, tigris: 435, box: 480, keys: 570, never: 750 },
  postsRead: 137, aired: 5,
};

type Cues = DiagramProps["cues"];
type Pt = readonly [number, number];

// ── geometry: 1920x1080, content stays 100 px inside every edge, bottom 150 px is the "never" band's ──
const SPR = { x: 420, y: 170, w: 940, h: 520 };            // the Sprite box
const COL = (SPR.w - 60) / 7;                              // one step column
const nodeX = (k: number) => SPR.x + 30 + COL / 2 + COL * k;
const NODE_Y = 335, NODE_R = 38;
const RAIL_Y = 240;                                        // every outside call rides this rail to the one gate
const GATE = { x: 1338, y: 195, w: 44, h: 90 };
const TRUNK_X = 1478;
const CHIP = { x: 1515, w: 300, h: 58, y0: 170, pitch: 76 };
const chipCy = (i: number) => CHIP.y0 + CHIP.pitch * i + CHIP.h / 2;
const BUCKET = { cx: TRUNK_X, top: 765, hTop: 130, hBot: 100, h: 110 };
const LISTENER = { cx: 1175, top: 772 };
const CLOCK = { cx: 190, cy: 405, r: 85 };
const ENTRY_X = SPR.x + 28;
const KEYS = ["apify", "pinecone", "jev", "ollama", "gemini", "tigris", "box"] as const;
const STEP_LABELS = [["Scrape"], ["Find", "duplicates"], ["Judge"], ["Write"], ["Voice"], ["Publish"], ["Archive"]];
const CHIP_LABELS = ["Apify", "Pinecone", "TypeSafe AI · Jev", "Ollama Cloud", "Google Gemini", "Tigris", "Box"];
const SHAPE_COLORS = [C.red, C.yellow, C.blue];            // circle, triangle, square: the site's three primaries
const PROBS = [0.71, 0.84, 0.66, 0.92, 0.78, 0.69, 0.88, 0.74];  // only for previewing: the video passes Jev's real scores (probs)
const WORDS = ["A", "LANGUAGE", "MODEL", "NEVER", "CHOOSES", "WHAT", "AIRS"];

// ── tiny helpers ──
const ramp = (t: number, at: number, dur: number, easing: (n: number) => number = OUT) =>
  interpolate(t, [at, at + dur], [0, 1], { ...clamp, easing });
const pop = (t: number, at: number, dur = 14) =>
  interpolate(t, [at, at + dur], [0.4, 1], { ...clamp, easing: Easing.out(Easing.back(2.2)) });
const bump = (n: number) => interpolate(n, [0, 3, 12], [0, 1, 0], clamp);   // quick flash that decays
const abs = (left: number, top: number): React.CSSProperties => ({ position: "absolute", left, top });

const segLens = (p: readonly Pt[]) => p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]));
const polyLen = (p: readonly Pt[]) => segLens(p).reduce((a, b) => a + b, 0);
const pointAt = (p: readonly Pt[], d: number): Pt => {
  const lens = segLens(p);
  let left = d;
  for (let i = 0; i < lens.length; i++) {
    if (left <= lens[i]) {
      const f = lens[i] ? left / lens[i] : 0;
      return [p[i][0] + (p[i + 1][0] - p[i][0]) * f, p[i][1] + (p[i + 1][1] - p[i][1]) * f];
    }
    left -= lens[i];
  }
  return p[p.length - 1];
};
const polyStr = (p: readonly Pt[]) => p.map((q) => q.join(",")).join(" ");

// A step's call leaves its node, rides the rail, goes out the gate, and fans to its chip.
const wirePath = (k: number): Pt[] => [
  [nodeX(k), NODE_Y - NODE_R], [nodeX(k), RAIL_Y], [GATE.x + GATE.w, RAIL_Y], [TRUNK_X, RAIL_Y],
  [TRUNK_X, chipCy(k)], [CHIP.x, chipCy(k)],
];
// Published pages take the same road, then drop down the trunk into the bucket.
const pagePath: Pt[] = [
  [nodeX(5), NODE_Y - NODE_R], [nodeX(5), RAIL_Y], [GATE.x + GATE.w, RAIL_Y], [TRUNK_X, RAIL_Y], [TRUNK_X, BUCKET.top + 45],
];

const Wire: React.FC<{ path: readonly Pt[]; p: number }> = ({ path, p }) => {
  if (p <= 0) return null;
  const L = polyLen(path);
  const [hx, hy] = pointAt(path, L * p);
  return (
    <>
      <polyline points={polyStr(path)} fill="none" stroke={C.ink} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round"
        strokeDasharray={`${L} ${L}`} strokeDashoffset={L * (1 - p)} />
      {p < 1 && <circle cx={hx} cy={hy} r={11} fill={C.red} stroke={C.ink} strokeWidth={3} />}
    </>
  );
};

// ── the posts: ~24 that fall away plus the `aired` that survive, derived from indexes (no randomness) ──
const FALL_N = 24;
type Dot = { i: number; lane: number; d: number; surv: number };   // surv: ordinal among survivors, or -1
const makeDots = (aired: number): Dot[] => {
  const n = FALL_N + aired;
  const ord = new Map<number, number>();
  for (let s = 0; s < aired; s++) ord.set(Math.floor(((s + 0.5) * n) / aired), s);
  return Array.from({ length: n }, (_, i) => ({ i, lane: (i * 2) % 3, d: i * 2.6, surv: ord.get(i) ?? -1 }));
};
const SURV_SPEED = 3.8, SURV_GAP = 96;                     // px per frame, px between survivors (a tag is ~80 px wide)

type DotState = { x: number; y: number; o: number; fill: string; r: number; tag: { v: number; o: number } | null; above?: boolean };
const dotState = (t: number, dot: Dot, c: Cues): DotState => {
  const tau = t - dot.d;
  const baseY = NODE_Y + (dot.lane - 1) * 13 + (((dot.i * 7) % 5) - 2) * 1.5;
  const born = interpolate(tau, [c.apify - 26, c.apify - 20], [0, 1], clamp);
  const xJudge = nodeX(2);
  if (tau <= c.jev) {
    const x = interpolate(tau, [c.apify - 26, c.apify, c.pinecone, c.jev], [ENTRY_X, nodeX(0), nodeX(1), xJudge], clamp);
    return { x, y: baseY, o: born, fill: C.ink, r: 5.5, tag: null };
  }
  if (dot.surv < 0) {                                      // a faller: leaves Judge, then drops and fades grey
    const run = 2.4 * (tau - c.jev);
    const stop = 56 + (((dot.i * 13) % 7) - 3) * 4;
    if (run < stop) return { x: xJudge + run, y: baseY, o: 1, fill: C.ink, r: 5.5, tag: null };
    const f = (run - stop) / 2.4;
    return { x: xJudge + stop + 0.12 * f * ((dot.i % 3) - 1), y: baseY + 0.5 * 0.4 * f * f, o: 1 - interpolate(f, [0, 26], [0, 1], clamp),
             fill: C.muted, r: 5.5, tag: null };
  }
  // a survivor: waits inside Judge for its turn, comes out red, and rides the belt carrying its probability
  const emerge = Math.max(c.jev + 20 + dot.surv * (SURV_GAP / SURV_SPEED), c.jev + dot.d + 16);
  const x = Math.min(nodeX(6), xJudge + Math.max(0, t - emerge) * SURV_SPEED);
  const tagO = ramp(t, emerge + 2, 8, Easing.linear) * interpolate(x, [nodeX(5) - 60, nodeX(5) - 20], [1, 0], clamp);
  const absorbed = interpolate(x, [nodeX(6) - 30, nodeX(6)], [1, 0], clamp);   // Archive takes the last ones in
  return { x, y: NODE_Y, o: t >= emerge ? absorbed : 1, fill: C.red, r: 7.5, tag: { v: dot.surv, o: tagO }, above: t >= emerge };
};

// ── pieces ──
const shapeEl = (kind: number, x: number, y: number, fill: string, stroke: string) => {
  const common = { fill, stroke, strokeWidth: 4, strokeLinejoin: "round" as const };
  if (kind === 0) return <circle cx={x} cy={y} r={NODE_R} {...common} />;
  if (kind === 1) return <polygon points={`${x},${y - NODE_R} ${x + 41},${y + 34} ${x - 41},${y + 34}`} {...common} />;
  return <rect x={x - NODE_R} y={y - NODE_R} width={NODE_R * 2} height={NODE_R * 2} {...common} />;
};

const Node: React.FC<{ k: number; t: number; cue: number }> = ({ k, t, cue }) => {
  const x = nodeX(k), kind = k % 3, lit = t >= cue;
  const s = lit ? interpolate(t, [cue, cue + 10], [1.3, 1], { ...clamp, easing: OUT }) : 1;
  return (
    <g style={{ scale: s, transformBox: "fill-box", transformOrigin: "center" }}>
      {lit && shapeEl(kind, x + 6, NODE_Y + 6, C.ink, C.ink)}
      {shapeEl(kind, x, NODE_Y, lit ? SHAPE_COLORS[kind] : C.card, lit ? C.ink : C.muted)}
    </g>
  );
};

const Clock: React.FC<{ t: number; wake: number }> = ({ t, wake }) => {
  const { cx, cy, r } = CLOCK;
  const sweepEnd = Math.max(wake - 2, 10);
  const minDeg = interpolate(t, [0, sweepEnd], [0, 288], { ...clamp, easing: OUT });   // :48 is 288 degrees round
  const at = (deg: number, len: number): Pt => [cx + len * Math.sin((deg * Math.PI) / 180), cy - len * Math.cos((deg * Math.PI) / 180)];
  const [mx, my] = at(minDeg, r - 22);
  const [hx, hy] = at(60 + (minDeg / 360) * 30, r - 44);
  const [px, py] = at(288, r - 18);
  return (
    <g>
      <circle cx={cx + 6} cy={cy + 6} r={r} fill={C.ink} />
      <circle cx={cx} cy={cy} r={r} fill={C.card} stroke={C.ink} strokeWidth={5} />
      {Array.from({ length: 12 }, (_, i) => {
        const [x1, y1] = at(i * 30, r - (i % 3 === 0 ? 20 : 13)); const [x2, y2] = at(i * 30, r - 6);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.ink} strokeWidth={i % 3 === 0 ? 5 : 3} strokeLinecap="round" />;
      })}
      <circle cx={px} cy={py} r={8} fill={C.red} stroke={C.ink} strokeWidth={2.5} opacity={ramp(t, sweepEnd - 4, 6, Easing.linear)} />
      <line x1={cx} y1={cy} x2={hx} y2={hy} stroke={C.ink} strokeWidth={8} strokeLinecap="round" />
      <line x1={cx} y1={cy} x2={mx} y2={my} stroke={C.ink} strokeWidth={5} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={8} fill={C.red} stroke={C.ink} strokeWidth={3} />
    </g>
  );
};

const Listener: React.FC<{ s: number }> = ({ s }) => {
  const { cx, top } = LISTENER;
  return (
    <g style={{ scale: s, transformBox: "fill-box", transformOrigin: "center" }}>
      <path d={`M${cx - 54},${top + 108} A54,54 0 0 1 ${cx + 54},${top + 108} Z`} fill={C.blue} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
      <circle cx={cx} cy={top + 38} r={26} fill={C.card} stroke={C.ink} strokeWidth={4} />
      <path d={`M${cx - 32},${top + 36} A32,32 0 0 1 ${cx + 32},${top + 36}`} fill="none" stroke={C.red} strokeWidth={8} strokeLinecap="round" />
      <rect x={cx - 42} y={top + 26} width={15} height={26} rx={4} fill={C.red} stroke={C.ink} strokeWidth={3} />
      <rect x={cx + 27} y={top + 26} width={15} height={26} rx={4} fill={C.red} stroke={C.ink} strokeWidth={3} />
    </g>
  );
};

const Page: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g>
    <rect x={x - 17} y={y - 22} width={34} height={44} fill={C.card} stroke={C.ink} strokeWidth={3} />
    <line x1={x - 9} y1={y - 8} x2={x + 9} y2={y - 8} stroke={C.ink} strokeWidth={3} />
    <line x1={x - 9} y1={y + 3} x2={x + 9} y2={y + 3} stroke={C.ink} strokeWidth={3} />
    <line x1={x - 9} y1={y + 14} x2={x + 3} y2={y + 14} stroke={C.ink} strokeWidth={3} />
  </g>
);

export const Diagram: React.FC<DiagramProps> = ({ cues: c, postsRead, aired, probs = PROBS }) => {
  const t = useCurrentFrame();
  const woke = ramp(t, c.wake + 9, 10);
  const slept = ramp(t, c.box + 45, 14);                    // ~1.5 s after the Archive step the Sprite goes back to sleep
  const lit = Math.max(0, woke - slept);
  const dimOp = 0.42 + 0.58 * lit;
  const dots = makeDots(aired);
  const gateKick = Math.max(...KEYS.map((k) => bump(t - (c[k] + 11))), bump(t - (c.tigris + 30)));

  const bucketIn = pop(t, c.tigris + 6), listenerIn = pop(t, c.tigris + 40);
  const pageT = (p: number) => interpolate(t, [c.tigris + 4 + p * 9, c.tigris + 52 + p * 9], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) });
  const streamOn = ramp(t, c.tigris + 56, 10, Easing.linear);
  const stampK = c.keys, never = c.never;
  const stampScale = t < stampK + 7 ? interpolate(t, [stampK, stampK + 7], [1.1, 1], { ...clamp, easing: Easing.in(Easing.quad) })
    : interpolate(t, [stampK + 7, stampK + 10, stampK + 17], [1, 0.94, 1], clamp);
  const readN = Math.round(interpolate(t, [c.apify, c.jev], [0, postsRead], { ...clamp, easing: OUT }));
  const airedN = Math.round(interpolate(t, [c.jev + 8, c.jev + 40], [0, aired], { ...clamp, easing: OUT }));

  return (
    <AbsoluteFill style={{ backgroundColor: C.paper, fontFamily: geo }}>
      {/* ───────────── geometry layer ───────────── */}
      <svg width={W} height={1080} style={{ position: "absolute", left: 0, top: 0 }}>
        {/* Sprite box */}
        <g opacity={dimOp}>
          <rect x={SPR.x + 8} y={SPR.y + 8} width={SPR.w} height={SPR.h} fill={C.ink} opacity={lit} />
          <rect x={SPR.x} y={SPR.y} width={SPR.w} height={SPR.h} fill={C.card} stroke={C.ink} strokeWidth={4} />
        </g>

        {/* clock + the wake-up pulse */}
        <Clock t={t} wake={c.wake} />
        <Wire path={[[CLOCK.cx + CLOCK.r + 10, CLOCK.cy], [SPR.x, CLOCK.cy]]} p={interpolate(t, [c.wake, c.wake + 10], [0, 1], { ...clamp, easing: OUT })} />

        {/* wires out through the gate */}
        {KEYS.map((k, i) => <Wire key={k} path={wirePath(i)} p={interpolate(t, [c[k] + 1, c[k] + 24], [0, 1], { ...clamp, easing: Easing.inOut(Easing.quad) })} />)}

        {/* the belt and the posts riding it */}
        <line x1={ENTRY_X} y1={NODE_Y} x2={nodeX(6)} y2={NODE_Y} stroke={C.ink} strokeWidth={3} strokeDasharray="2 10" strokeLinecap="round"
          opacity={0.5 * ramp(t, c.apify - 26, 8, Easing.linear) * dimOp} />
        {dots.map((d) => {
          const s = dotState(t, d, c);
          return s.o > 0.01 && !s.above ? <circle key={d.i} cx={s.x} cy={s.y} r={s.r} fill={s.fill} stroke={C.ink} strokeWidth={1.5} opacity={s.o} /> : null;
        })}

        {/* step nodes */}
        <g opacity={dimOp}>{KEYS.map((k, i) => <Node key={k} k={i} t={t} cue={c[k]} />)}</g>
        {dots.map((d) => {
          const s = dotState(t, d, c);
          return s.o > 0.01 && s.above ? <circle key={d.i} cx={s.x} cy={s.y} r={s.r} fill={s.fill} stroke={C.ink} strokeWidth={2.5} opacity={s.o} /> : null;
        })}

        {/* the one gate */}
        <g opacity={0.42 + 0.58 * woke} style={{ scale: 1 + 0.1 * gateKick, transformBox: "fill-box", transformOrigin: "center" }}>
          <rect x={GATE.x + 5} y={GATE.y + 5} width={GATE.w} height={GATE.h} fill={C.ink} />
          <rect x={GATE.x} y={GATE.y} width={GATE.w} height={GATE.h} fill={C.yellow} stroke={C.ink} strokeWidth={4} />
          {[0, 1, 2].map((i) => <line key={i} x1={GATE.x + 9} x2={GATE.x + GATE.w - 9} y1={GATE.y + 22 + i * 23} y2={GATE.y + 22 + i * 23} stroke={C.ink} strokeWidth={4} strokeLinecap="round" />)}
        </g>
        <line x1={GATE.x + GATE.w / 2} y1={156} x2={GATE.x + GATE.w / 2} y2={GATE.y - 2} stroke={C.ink} strokeWidth={3} opacity={ramp(t, c.apify, 8, Easing.linear)} />

        {/* the Judge's ring, drawn above the dim Sprite so it stays lit */}
        {t >= never && (
          <g>
            <Node k={2} t={t} cue={c.jev} />
            <circle cx={nodeX(2)} cy={NODE_Y} r={58} fill="none" stroke={C.red} strokeWidth={7} opacity={ramp(t, never, 8, Easing.linear)}
              style={{ scale: (1.7 - 0.7 * ramp(t, never, 12)) * (1 + 0.04 * Math.sin((t - never) / 6)), transformBox: "fill-box", transformOrigin: "center" }} />
            <line x1={nodeX(2)} y1={438} x2={nodeX(2)} y2={520} stroke={C.ink} strokeWidth={3} opacity={ramp(t, never + 4, 6, Easing.linear)} />
          </g>
        )}

        {/* pages dropping into the bucket */}
        {t >= c.tigris + 4 && [0, 1, 2].map((p) => {
          const s = pageT(p);
          if (s <= 0 || s >= 1) return null;
          const [x, y] = pointAt(pagePath, polyLen(pagePath) * s);
          return <Page key={p} x={x} y={y} />;
        })}
        <g opacity={streamOn}>
          <line x1={1380} y1={822} x2={1244} y2={822} stroke={C.ink} strokeWidth={3} strokeDasharray="10 10" strokeLinecap="round" />
          {[0, 1, 2].map((j) => <circle key={j} cx={1380 - ((t * 2.5 + j * 45) % 136)} cy={822} r={7} fill={C.red} stroke={C.ink} strokeWidth={2.5} />)}
        </g>
        {/* bucket, with page corners peeking over the rim as they land */}
        <g style={{ scale: bucketIn, transformBox: "fill-box", transformOrigin: "center", opacity: ramp(t, c.tigris + 6, 4, Easing.linear) }}>
          {[-44, 0, 44].map((dx, p) => (
            <g key={p} opacity={pageT(p) >= 1 ? 1 : 0} style={{ rotate: `${(p - 1) * 7}deg`, transformBox: "fill-box", transformOrigin: "center" }}>
              <rect x={BUCKET.cx + dx - 17} y={BUCKET.top - 32} width={34} height={44} fill={C.card} stroke={C.ink} strokeWidth={3} />
              <line x1={BUCKET.cx + dx - 9} y1={BUCKET.top - 20} x2={BUCKET.cx + dx + 9} y2={BUCKET.top - 20} stroke={C.ink} strokeWidth={3} />
            </g>
          ))}
          <polygon points={`${BUCKET.cx - BUCKET.hTop + 6},${BUCKET.top + 6} ${BUCKET.cx + BUCKET.hTop + 6},${BUCKET.top + 6} ${BUCKET.cx + BUCKET.hBot + 6},${BUCKET.top + BUCKET.h + 6} ${BUCKET.cx - BUCKET.hBot + 6},${BUCKET.top + BUCKET.h + 6}`} fill={C.ink} />
          <polygon points={`${BUCKET.cx - BUCKET.hTop},${BUCKET.top} ${BUCKET.cx + BUCKET.hTop},${BUCKET.top} ${BUCKET.cx + BUCKET.hBot},${BUCKET.top + BUCKET.h} ${BUCKET.cx - BUCKET.hBot},${BUCKET.top + BUCKET.h}`}
            fill={C.blue} stroke={C.ink} strokeWidth={4} strokeLinejoin="round" />
          <rect x={BUCKET.cx - BUCKET.hTop - 12} y={BUCKET.top - 8} width={BUCKET.hTop * 2 + 24} height={16} fill={C.ink} />
        </g>

        {/* the one listener, served from the bucket */}
        <g opacity={ramp(t, c.tigris + 40, 4, Easing.linear)}><Listener s={listenerIn} /></g>
      </svg>

      {/* ───────────── text layer ───────────── */}
      {/* the Sprite's tab and its asleep / awake badge */}
      <div style={{ position: "absolute", left: SPR.x, bottom: 1080 - SPR.y - 2, display: "flex", alignItems: "center", gap: 22, opacity: dimOp }}>
        <div style={{ background: C.ink, color: C.paper, fontFamily: black, fontSize: 44, lineHeight: 1.1, padding: "8px 20px 6px" }}>Fly.io Sprite</div>
        <div style={{ position: "relative", height: 46, width: 180 }}>
          <Badge text="zzz asleep" op={1 - lit} bg={C.card} color={C.muted} />
          <Badge text="awake" op={lit} bg={C.yellow} color={C.ink} />
        </div>
      </div>
      <div style={{ ...abs(SPR.x + 30, SPR.y + 14), fontSize: 28, fontWeight: 500, color: C.ink2, opacity: dimOp, whiteSpace: "nowrap" }}>
        a real computer: database, ffmpeg, memory
      </div>

      {/* step labels */}
      {STEP_LABELS.map((lines, i) => (
        <div key={i} style={{ ...abs(nodeX(i) - 70, 400), width: 140, textAlign: "center", fontSize: 28, fontWeight: 700, lineHeight: 1.12,
          color: t >= c[KEYS[i]] ? C.ink : C.muted, opacity: dimOp }}>
          {lines.map((l) => <div key={l}>{l}</div>)}
        </div>
      ))}

      {/* gate label */}
      <div style={{ position: "absolute", right: W - (GATE.x + GATE.w + 22), top: 112, fontSize: 30, fontWeight: 800, letterSpacing: "0.04em", whiteSpace: "nowrap",
        opacity: ramp(t, c.apify, 8, Easing.linear) }}>
        connector gateway
      </div>

      {/* left: the timer */}
      <div style={{ ...abs(100, 243), border: `3px solid ${C.ink}`, background: C.card, fontSize: 28, fontWeight: 700, padding: "6px 16px", whiteSpace: "nowrap" }}>
        Cloudflare timer
      </div>
      <div style={{ ...abs(100, 512), fontSize: 44, fontWeight: 800, lineHeight: 1.08, whiteSpace: "nowrap" }}>
        <div>every hour</div>
        <div>at <span style={{ color: C.redText }}>:48</span></div>
      </div>

      {/* connector chips */}
      {CHIP_LABELS.map((label, i) => {
        const cue = c[KEYS[i]], kind = i % 3;
        const flash = bump(t - (cue + 24));
        return (
          <div key={label} style={{ ...abs(CHIP.x, CHIP.y0 + CHIP.pitch * i), width: CHIP.w, height: CHIP.h, boxSizing: "border-box", display: "flex", alignItems: "center",
            gap: 10, padding: "0 10px 0 14px", border: `4px solid ${C.ink}`, boxShadow: `5px 5px 0 ${flash > 0.02 ? C.red : C.ink}`, background: C.card,
            fontSize: 28, fontWeight: 700, whiteSpace: "nowrap", opacity: ramp(t, cue, 4, Easing.linear), scale: pop(t, cue) }}>
            <div style={{ width: 20, height: 20, flexShrink: 0, background: SHAPE_COLORS[kind], border: `2px solid ${C.ink}`, boxSizing: "border-box",
              borderRadius: kind === 0 ? "50%" : 0, clipPath: kind === 1 ? "polygon(50% 0, 100% 100%, 0 100%)" : undefined }} />
            {label}
          </div>
        );
      })}

      {/* survivors' probability tags */}
      {dots.map((d) => {
        const s = dotState(t, d, c);
        if (!s.tag || s.tag.o < 0.02) return null;
        return (
          <div key={d.i} style={{ ...abs(s.x - 40, NODE_Y - 84), width: 80, height: 40, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center",
            background: C.card, border: `3px solid ${C.ink}`, fontFamily: mono, fontSize: 28, opacity: s.tag.o }}>
            {probs[s.tag.v % probs.length].toFixed(2)}
          </div>
        );
      })}

      {/* Judge caption (ring and leader are in the geometry layer) */}
      {t >= never && (
        <div style={{ ...abs(438, 520), background: C.yellow, border: `4px solid ${C.ink}`, boxShadow: `5px 5px 0 ${C.ink}`, fontSize: 28, fontWeight: 700,
          padding: "8px 20px", whiteSpace: "nowrap", opacity: ramp(t, never + 6, 8, Easing.linear), translate: `0 ${interpolate(t, [never + 6, never + 16], [14, 0], { ...clamp, easing: OUT })}px` }}>
          Jev decides · code applies the rule
        </div>
      )}
      {t >= never && (
        <div style={{ ...abs(nodeX(2) - 70, 400), width: 140, textAlign: "center", fontSize: 28, fontWeight: 700, lineHeight: 1.12 }}>Judge</div>
      )}

      {/* the 0 API KEYS stamp */}
      {t >= stampK && (
        <div style={{ ...abs(978, 506), width: 360, boxSizing: "border-box", textAlign: "center", background: C.card, border: `6px solid ${C.red}`, color: C.red,
          padding: "8px 12px 10px", rotate: `${interpolate(t, [stampK, stampK + 7], [-10, -6], clamp)}deg`, scale: stampScale, opacity: ramp(t, stampK, 3, Easing.linear) }}>
          <div style={{ fontFamily: black, fontSize: 50, lineHeight: 1.1, whiteSpace: "nowrap" }}>0 API KEYS</div>
          <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.15, color: C.redText }}>in the Sprite, the code<br />or the repo</div>
        </div>
      )}

      {/* bucket and listener labels */}
      <div style={{ ...abs(BUCKET.cx, 888), translate: "-50% 0", fontSize: 30, fontWeight: 800, letterSpacing: "0.04em", whiteSpace: "nowrap", opacity: ramp(t, c.tigris + 6, 6, Easing.linear) }}>public bucket</div>
      <div style={{ ...abs(LISTENER.cx, 888), translate: "-50% 0", fontSize: 30, fontWeight: 800, letterSpacing: "0.04em", whiteSpace: "nowrap", opacity: ramp(t, c.tigris + 40, 6, Easing.linear) }}>one listener</div>

      {/* running count */}
      <div style={{ ...abs(100, 786), fontFamily: mono, fontSize: 46, whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: 14, opacity: ramp(t, c.apify - 20, 8, Easing.linear) }}>
        <span><span style={{ display: "inline-block", minWidth: "3ch", textAlign: "right" }}>{readN}</span> posts read</span>
        <svg width={64} height={30} viewBox="0 0 64 30" style={{ opacity: ramp(t, c.jev, 6, Easing.linear) }}>
          <line x1={3} y1={15} x2={55} y2={15} stroke={C.ink} strokeWidth={5} strokeLinecap="round" />
          <polyline points="42,3 58,15 42,27" fill="none" stroke={C.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span style={{ opacity: ramp(t, c.jev, 6, Easing.linear), color: C.redText }}>{airedN} aired</span>
      </div>

      {/* the closing band: the bottom 150 px, replacing the captions */}
      {t >= never && (
        <div style={{ position: "absolute", left: 0, top: 930, width: W, height: 150, background: C.ink, display: "flex", alignItems: "center", justifyContent: "center",
          gap: 20, translate: `0 ${interpolate(t, [never, never + 14], [150, 0], { ...clamp, easing: OUT })}px` }}>
          {WORDS.map((w, i) => (
            <span key={i} style={{ fontFamily: black, fontSize: 58, color: C.yellow, whiteSpace: "nowrap", opacity: ramp(t, never + 8 + i * 5, 5, Easing.linear),
              translate: `0 ${interpolate(t, [never + 8 + i * 5, never + 8 + i * 5 + 8], [22, 0], { ...clamp, easing: OUT })}px` }}>{w}</span>
          ))}
        </div>
      )}
    </AbsoluteFill>
  );
};

const Badge: React.FC<{ text: string; op: number; bg: string; color: string }> = ({ text, op, bg, color }) => (
  <div style={{ position: "absolute", left: 0, top: 0, height: 46, boxSizing: "border-box", display: "flex", alignItems: "center", padding: "0 16px",
    border: `3px solid ${color === C.muted ? C.muted : C.ink}`, background: bg, color, fontSize: 30, fontWeight: 700, letterSpacing: "0.04em", whiteSpace: "nowrap", opacity: op }}>
    {text}
  </div>
);
