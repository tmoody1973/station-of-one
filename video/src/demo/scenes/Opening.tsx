// Scenes 1-3: the cold open, the news, and how an hour gets made (control room → diagram → the real decision log).
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { IdBlock } from "../../IdBlock";
import type { DemoProps, Mark, ScenePlan, Shot } from "../data";
import { f, wordAt } from "../data";
import { Bars, Screen, Spoken, Tag, center, fade, fitTop, fromTop, pop, rise } from "../kit";
import { C, H, OUT, W, black, clamp, geo } from "../theme";
import { Diagram } from "./Diagram";

export type SceneProps = { p: DemoProps; sp: ScenePlan };
const NONE: Mark = { x: 0, y: 0, w: 1920, h: 400, text: "" };
export const mark = (s: Shot, key: string, i = 0): Mark => s.marks[key]?.[i] ?? NONE;
export const findMark = (s: Shot, key: string, re: RegExp): Mark => s.marks[key]?.find((m) => re.test(m.text)) ?? mark(s, key);
const num = (n: number) => Math.round(n).toLocaleString("en-US");

// ---- 1. Cold open: frame 0 is the poster; then the station introduces itself -------------------------------------
export const ColdOpen: React.FC<SceneProps & { poster: React.FC }> = ({ p, sp, poster: Poster }) => {
  const frame = useCurrentFrame();
  const at = (re: RegExp) => sp.at.vo + wordAt(p.vo.open.caps, re);
  const lines: [string, number, string][] = [
    ["20 years on the radio.", at(/twenty|20/i) - 4, C.white],
    ["This week he built me:", at(/built/i) - 6, C.yellow],
    ["a station with exactly", at(/station/i) - 4, C.white],
    ["one listener.", at(/one\b/i) - 2, C.white],
  ];
  const him = at(/him/i);
  return (
    <AbsoluteFill style={{ backgroundColor: C.dark }}>
      <div style={{ position: "absolute", left: 150, top: 330, scale: pop(frame, 20, 9) }}><IdBlock size={150} /></div>
      <div style={{ position: "absolute", left: 150, top: 740, width: 470, fontFamily: geo, fontWeight: 800, fontSize: 26, lineHeight: 1.5, letterSpacing: "0.14em", color: "#b8bcc4", ...rise(frame, 34) }}>
        station of one<br />fly.io hacksgiving 2026
      </div>
      <div style={{ position: "absolute", left: 700, top: 230, right: 70, display: "flex", flexDirection: "column", gap: 8 }}>
        {lines.map(([text, t, color]) => (
          <div key={text} style={{ fontFamily: black, fontSize: 86, lineHeight: 1.08, color, whiteSpace: "nowrap", ...rise(frame, t, 60) }}>{text}</div>
        ))}
        <div style={{ alignSelf: "flex-start", marginTop: 26, background: C.red, color: C.white, fontFamily: black, fontSize: 120, lineHeight: 1, padding: "10px 34px 16px",
                      boxShadow: `12px 12px 0 ${C.yellow}`, scale: pop(frame, him - 2, 8), transformOrigin: "0 50%" }}>Him.</div>
      </div>
      {frame < 26 ? (  // the poster: what a site shows before anyone presses play
        <AbsoluteFill style={{ opacity: interpolate(frame, [16, 25], [1, 0], clamp) }}>
          <div style={{ width: 1280, height: 720, scale: "1.5", transformOrigin: "0 0" }}><Poster /></div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

// ---- 2. The news: the real open, what it read today, the lead story and its source -------------------------------
export const News: React.FC<SceneProps> = ({ p, sp }) => {
  const frame = useCurrentFrame();
  const { open, vo, lead } = sp.at;
  const phone = p.shots["hour-phone"], story = p.shots.story, facts = p.facts;
  const leadMark = findMark(phone, "heads", new RegExp(facts.leadHeadline.slice(0, 14).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
  const src = mark(story, "source"), why = findMark(story, "heads", /why this aired/i);
  const PX = 150, PY = 104, PW = 390, PH = 820;
  const count = (to: number, a: number) => num(interpolate(frame, [a, a + 34], [0, to], { ...clamp, easing: OUT }));
  const tap = lead + 16, show = lead + 30;
  const panelIn = interpolate(frame, [show, show + 16], [W, 640], { ...clamp, easing: OUT });
  return (
    <AbsoluteFill style={{ backgroundColor: C.paper }}>
      <Screen shot={phone} frame={frame} x={PX} y={PY} w={PW} h={PH} radius={46} bezel={12} shadow={C.red}
              cam={[{ f: 0, cy: fromTop(phone, PW, PH, 0), zoom: 1 }, { f: vo, cy: fromTop(phone, PW, PH, 0), zoom: 1 },
                    { f: lead + 6, cy: fromTop(phone, PW, PH, Math.max(0, leadMark.y - 330)), zoom: 1 }]}
              rings={[{ mark: leadMark, at: tap, color: C.red, pad: 6 }]} />
      {/* the open, as it aired */}
      <div style={{ position: "absolute", left: 640, top: 120, right: 100, opacity: interpolate(frame, [vo - 8, vo], [1, 0], clamp) }}>
        <Tag text={`on air · ${facts.hourLabel} · nov 28`} color={C.red} style={{ ...rise(frame, open - 4) }} />
        <Spoken caps={p.clips.newsOpen.caps} frame={frame - open} size={104} style={{ marginTop: 34, maxWidth: 1140 }} />
        <Bars wav={p.clips.newsOpen.wav} frame={frame - open} style={{ position: "absolute", left: 0, top: 560, width: 1100, height: 180 }} />
      </div>
      {/* what it read so he didn't */}
      <div style={{ position: "absolute", left: 640, top: 150, right: 100, opacity: Math.min(fade(frame, vo, 8), interpolate(frame, [show - 8, show], [1, 0], clamp)) }}>
        <Tag text="today, so far" />
        <div style={{ fontFamily: black, fontSize: 260, lineHeight: 1, color: C.ink, marginTop: 10 }}>{count(facts.postsToday, vo + 6)}</div>
        <div style={{ fontFamily: geo, fontWeight: 700, fontSize: 60, color: C.ink2, marginTop: 4 }}>posts read, so he didn’t</div>
        <div style={{ display: "flex", gap: 28, marginTop: 44 }}>
          <div style={{ background: C.yellow, border: `4px solid ${C.ink}`, boxShadow: `8px 8px 0 ${C.ink}`, padding: "14px 30px", fontFamily: black, fontSize: 66,
                        scale: pop(frame, vo + 44), transformOrigin: "0 50%" }}>{facts.airedToday} made air</div>
          <div style={{ border: `4px solid ${C.ink}`, padding: "14px 30px", fontFamily: black, fontSize: 66, color: C.muted, scale: pop(frame, vo + 54), transformOrigin: "0 50%" }}>
            {num(facts.notAiredToday)} did not</div>
        </div>
      </div>
      {/* the story's own page, and where the claim was posted */}
      <div style={{ position: "absolute", left: panelIn - 640, top: 0, width: W, height: H, opacity: frame >= show ? 1 : 0 }}>
        <Screen shot={story} frame={frame} x={640} y={PY} w={1180} h={PH} label="the story’s own page · every claim says where it was posted"
                cam={[{ f: show, cy: fromTop(story, 1180, PH, 150), zoom: 1 }, { f: show + 40, cy: fromTop(story, 1180, PH, 150), zoom: 1 },
                      { f: show + 70, ...center(why), cx: 960, zoom: 1.45 }]}
                rings={[{ mark: src, at: show + 36, label: "the source, linked" }, { mark: why, at: show + 84, color: C.blue, label: "why it aired: Jev’s score" }]} />
      </div>
    </AbsoluteFill>
  );
};

// ---- 3. How an hour gets made --------------------------------------------------------------------------------------
export const Hour: React.FC<SceneProps> = ({ p, sp }) => {
  const frame = useCurrentFrame();
  const shot = p.shots.control8, a = sp.at;
  const X = 80, Y = 100, SW = 1760, SH = 830;
  const tiles = shot.marks.tile ?? [], tools = shot.marks.tool ?? [], steps = shot.marks.step ?? [], scores = shot.marks.score ?? [], posts = shot.marks.post ?? [];
  const stepsMid = steps.length ? (steps[0].y + steps[steps.length - 1].y + steps[steps.length - 1].h) / 2 : 700;
  const scan = a.vo + f(1900);
  // the log's rows run from the verdict (left of the score) to the end of the post's text
  const logL = scores.length ? scores[0].x - 80 : 1180, logR = posts.length ? posts[0].x + posts[0].w + 16 : 1560;
  const logY = scores.length ? scores[0].y : 470;
  const logCam = fitTop(shot, { x: logL, y: logY - 14, w: logR - logL, h: 400, text: "" }, 1040, SH, 20);
  const pr = frame - a.proof;
  return (
    <AbsoluteFill style={{ backgroundColor: C.paper }}>
      {frame < a.diagram ? (
        <Screen shot={shot} frame={frame} x={X} y={Y} w={SW} h={SH} label={`the control room · ${p.facts.hourLabel} · every step and its tool`}
                cam={[{ f: 0, cy: fromTop(shot, SW, SH, 150), zoom: 1 }, { f: scan - 10, cy: fromTop(shot, SW, SH, 150), zoom: 1 },
                      { f: scan + 30, cx: 800, cy: stepsMid - 40, zoom: 1.28 }, { f: a.diagram, cx: 800, cy: stepsMid + 60, zoom: 1.28 }]}
                rings={[...tiles.map((m, i) => ({ mark: m, at: 14 + i * 7, until: scan - 4, color: [C.red, C.yellow, C.blue, C.ink][i % 4], pad: 4 })),
                        ...tools.map((m, i) => ({ mark: m, at: scan + 24 + i * 6, until: scan + 24 + i * 6 + 22, pad: 5 }))]} />
      ) : null}
      <Sequence from={a.diagram} durationInFrames={a.proof - a.diagram} name="Diagram">
        <Diagram cues={{ wake: 12, apify: a.apify, pinecone: a.pinecone, jev: a.jev, ollama: a.ollama, gemini: a.gemini, tigris: a.tigris, box: a.box, keys: a.keys, never: a.never }}
                 postsRead={p.facts.postsHour} aired={p.facts.airedHour} probs={p.facts.airedScores.map((x) => x / 100)} />
      </Sequence>
      {frame >= a.proof ? (
        <>
          <div style={{ position: "absolute", left: 110, top: 230, width: 650 }}>
            <div style={{ fontFamily: black, fontSize: 80, lineHeight: 1.06, color: C.ink, ...rise(pr, 4, 50) }}>
              Jev decides.<br /><span style={{ color: C.red }}>Code applies the rule.</span><br />A model only writes.
            </div>
            <div style={{ fontFamily: geo, fontWeight: 700, fontSize: 36, lineHeight: 1.3, color: C.ink2, marginTop: 34, ...rise(pr, 16) }}>
              {p.facts.decisions} decisions this hour, each one logged with its probability.
            </div>
          </div>
          <Screen shot={shot} frame={frame} x={800} y={Y} w={1040} h={SH} label={`the real log · ${p.facts.hourLabel}`}
                  cam={[{ f: a.proof, ...logCam }, { f: a.proof + f(3600), ...logCam, cy: logCam.cy + 14 }]}
                  rings={scores.slice(0, 5).map((m, i) => ({ mark: m, at: a.proof + 10 + i * 9, color: i === 0 ? C.yellow : C.red, pad: 3 }))} />
        </>
      ) : null}
    </AbsoluteFill>
  );
};
