// Scenes 4-7: the Sprite, the music stations, The Table, the end card.
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { IdBlock } from "../../IdBlock";
import type { DemoProps } from "../data";
import { f, wordAt } from "../data";
import { Bars, Screen, Shapes, Spoken, Tag, center, fade, fitTop, fromTop, pop, rise } from "../kit";
import { C, H, OUT, W, black, clamp, geo, mono } from "../theme";
import { findMark, mark } from "./Opening";
import type { SceneProps } from "./Opening";

const X = 80, Y = 100, SW = 1760, SH = 830;

// ---- 4. The Sprite: the real checkpoint list, then the station grading itself ---------------------------------------
export const SpriteScene: React.FC<SceneProps> = ({ p, sp }) => {
  const frame = useCurrentFrame();
  const caps = p.vo.sprite.caps, w = (re: RegExp) => sp.at.vo + wordAt(caps, re);
  const cmd = "sprite checkpoint list -s brave-indigo-lion";
  const typed = cmd.slice(0, Math.max(0, Math.floor((frame - 8) * 1.6)));
  const linesAt = 8 + Math.ceil(cmd.length / 1.6) + 8;
  const states: [string, string, number][] = [[":48", "a timer wakes it", w(/timer/i)], ["▶", "it builds the hour", w(/build/i)],
                                              ["✓", "saves a checkpoint", w(/checkpoint/i)], ["z", "goes back to sleep", w(/sleep/i)]];
  const mem = sp.at.memory, front = p.shots.front, box = findMark(front, "box", /^corrections/i);
  const out = interpolate(frame, [mem - 4, mem + 12], [0, -1300], { ...clamp, easing: OUT });
  return (
    <AbsoluteFill style={{ backgroundColor: C.dark }}>
      <div style={{ position: "absolute", left: 110 + out, top: 130, width: 1120, height: 640, background: "#0b0c0e", border: `4px solid ${C.white}`, boxShadow: `12px 12px 0 ${C.red}` }}>
        <div style={{ height: 52, background: C.white, color: C.ink, fontFamily: geo, fontWeight: 800, fontSize: 24, letterSpacing: "0.1em", lineHeight: "52px", paddingLeft: 20 }}>
          the sprite · real output, nov 28
        </div>
        <div style={{ padding: "26px 28px", fontFamily: mono, fontSize: 27, lineHeight: 1.75, color: "#d9dce3", whiteSpace: "pre" }}>
          <div><span style={{ color: C.yellow }}>$ </span>{typed}{frame < linesAt && frame % 16 < 9 ? "▌" : ""}</div>
          {frame >= linesAt ? <div style={{ color: "#8b909b" }}>ID     CREATED              COMMENT</div> : null}
          {p.facts.checkpoints.map((line, i) => {
            const [id, day, time, ...rest] = line.trim().split(/\s+/), t = linesAt + 5 + i * 5, hot = i === 0 && frame >= w(/checkpoint/i);
            return frame >= t ? (
              <div key={id} style={{ background: hot ? C.yellow : "transparent", color: hot ? C.ink : "#d9dce3", margin: "0 -10px", padding: "0 10px" }}>
                {id.padEnd(7)}{day} {time}  {rest.join(" ")}
              </div>
            ) : null;
          })}
        </div>
      </div>
      <div style={{ position: "absolute", left: 1300, top: 130, width: 520, display: "flex", flexDirection: "column", gap: 22, opacity: interpolate(frame, [mem - 4, mem + 6], [1, 0], clamp) }}>
        <Tag text="one fly.io sprite · a real computer" color={C.red} style={{ alignSelf: "flex-start", ...rise(frame, 6) }} />
        {states.map(([icon, label, t]) => {
          const on = frame >= t;
          return (
            <div key={label} style={{ display: "flex", alignItems: "center", gap: 22, border: `4px solid ${on ? C.yellow : "#3a3d44"}`, background: on ? C.yellow : "transparent",
                                      color: on ? C.ink : "#8b909b", padding: "16px 22px", scale: String(interpolate(frame, [t, t + 6, t + 14], [1, 1.06, 1], clamp)) }}>
              <span style={{ fontFamily: black, fontSize: 52, width: 110, textAlign: "center" }}>{icon}</span>
              <span style={{ fontFamily: geo, fontWeight: 800, fontSize: 38 }}>{label}</span>
            </div>
          );
        })}
      </div>
      {frame >= mem - 4 ? (  // "I keep my memory": the front page's Corrections box
        <div style={{ position: "absolute", inset: 0, translate: `0px ${interpolate(frame, [mem - 4, mem + 14], [H, 0], { ...clamp, easing: OUT })}px` }}>
          <Screen shot={front} frame={frame} x={110} y={150} w={1040} h={640} shadow={C.yellow} label="the front page · corrections, every morning"
                  cam={[{ f: mem, ...fitTop(front, box, 1040, 640, 14) }, { f: mem + f(6000), ...fitTop(front, box, 1040, 640, 14), cy: fitTop(front, box, 1040, 640, 14).cy + 30 }]}
                  rings={[{ mark: box, at: mem + 18, color: C.red, pad: 6 }]} />
          <div style={{ position: "absolute", left: 1230, top: 170, width: 600 }}>
            <div style={{ fontFamily: black, fontSize: 250, lineHeight: 0.95, color: C.yellow, ...rise(frame, mem + 20, 70) }}>
              {p.facts.correctionsStill}<span style={{ fontSize: 110, color: C.white }}> of {p.facts.correctionsCalled}</span>
            </div>
            <div style={{ fontFamily: geo, fontWeight: 700, fontSize: 42, lineHeight: 1.25, color: C.white, marginTop: 20, ...rise(frame, mem + 30) }}>
              of last week’s calls were still being talked about. It says so, on its own front page.
            </div>
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// ---- One real record through the music meeting: the question, Jev's answer, the rule in code -------------------------
const Step: React.FC<{ frame: number; at: number; tag: string; bg: string; fg?: string; children: React.ReactNode }> = ({ frame, at, tag, bg, fg = C.ink, children }) => (
  <div style={{ flex: 1, background: bg, color: fg, border: `4px solid ${C.ink}`, boxShadow: `10px 10px 0 ${C.ink}`, padding: "20px 24px 26px", display: "flex", flexDirection: "column",
                gap: 14, scale: pop(frame, at, 11), opacity: fade(frame, at, 4) }}>
    <span style={{ fontFamily: geo, fontWeight: 800, fontSize: 24, letterSpacing: "0.12em", textTransform: "lowercase", color: fg === C.ink ? C.redText : C.yellow }}>{tag}</span>
    {children}
  </div>
);
const Arrow: React.FC<{ frame: number; at: number }> = ({ frame, at }) => (
  <svg width={46} height={40} viewBox="0 0 46 40" style={{ alignSelf: "center", flex: "none", opacity: fade(frame, at - 4, 6) }}>
    <path d="M2 20 H38 M24 6 L40 20 L24 34" fill="none" stroke={C.ink} strokeWidth={7} />
  </svg>
);
const MeetingAsk: React.FC<{ p: DemoProps; a: Record<string, number>; frame: number }> = ({ p, a, frame }) => {
  const meet = p.shots.meeting, row = p.facts.meetingRow;
  const cat = (meet.marks.heads ?? []).find((h) => h.text.startsWith(`${row.to} ·`))?.text ?? row.to;
  const pv = interpolate(frame, [a.answer, a.answer + 20], [0, row.p], { ...clamp, easing: OUT });
  return (
    <>
      <Screen shot={meet} frame={frame} x={X} y={Y} w={SW} h={300} shadow={C.yellow} label="the music meeting · one real decision"
              cam={[{ f: a.ask, cx: row.mark.x + row.mark.w / 2, cy: row.mark.y + row.mark.h / 2 + 70, zoom: 1.45 }]}
              rings={[{ mark: row.mark, at: a.ask + 8, pad: 4 }]} />
      <div style={{ position: "absolute", left: X, right: X, top: 470, height: 400, display: "flex", alignItems: "stretch", gap: 20 }}>
        <Step frame={frame} at={a.ask + 6} tag="a new record" bg={C.card}>
          <div style={{ fontFamily: black, fontSize: 54, lineHeight: 1.05 }}>{row.title}</div>
          <div style={{ fontFamily: geo, fontWeight: 700, fontSize: 34, color: C.ink2 }}>{row.artist}</div>
        </Step>
        <Arrow frame={frame} at={a.question} />
        <Step frame={frame} at={a.question} tag="one question, to Jev" bg={C.ink} fg={C.white}>
          <div style={{ fontFamily: black, fontSize: 46, lineHeight: 1.12 }}>"Should this join the rotation?"</div>
        </Step>
        <Arrow frame={frame} at={a.answer} />
        <Step frame={frame} at={a.answer} tag="Jev’s answer" bg={C.yellow}>
          <div style={{ fontFamily: black, fontSize: 150, lineHeight: 1 }}>{pv.toFixed(2)}</div>
          <div style={{ fontFamily: geo, fontWeight: 800, fontSize: 30 }}>a probability</div>
        </Step>
        <Arrow frame={frame} at={a.rule} />
        <Step frame={frame} at={a.rule} tag="the rule, in code" bg={C.card}>
          <div style={{ fontFamily: black, fontSize: 62, lineHeight: 1.05 }}>0.60 or more</div>
          <div style={{ alignSelf: "flex-start", background: C.red, color: C.white, fontFamily: geo, fontWeight: 800, fontSize: 34, padding: "8px 18px", marginTop: 6,
                        scale: pop(frame, a.added, 9), transformOrigin: "0 50%" }}>added · {cat}</div>
        </Step>
      </div>
    </>
  );
};

// ---- 5. The music stations ----------------------------------------------------------------------------------------
export const Music: React.FC<SceneProps> = ({ p, sp }) => {
  const frame = useCurrentFrame(), a = sp.at;
  const rl = p.shots.rhythm, jazz = p.shots.jazz, meet = p.shots.meeting, how = p.shots.how;
  // the break on screen is the one you hear: matched by the clip's own words (its third word is the artist it back-announces)
  const heard = (p.clips.brk.caps[2]?.text ?? "").replace(/[^\w]/g, "");
  const brk = findMark(rl, "brk", new RegExp(heard || "according to", "i")), dec = findMark(meet, "heads", /decisions/i), clocks = mark(how, "clocks");
  const adds = (meet.marks.p ?? []).filter((m) => m.y > dec.y).slice(0, 5);
  const idOn = frame >= a.id - 4 && frame < a.brk;
  const n = Math.round(interpolate(frame, [a.meeting + 10, a.meeting + 50], [0, p.facts.meetingAdds], { ...clamp, easing: OUT }));
  const never = p.vo.meeting.caps.filter((c) => c.startMs >= (p.vo.meeting.caps.find((x) => /^\s*No\b/.test(x.text))?.startMs ?? 0));
  return (
    <AbsoluteFill style={{ backgroundColor: C.paper }}>
      {frame < a.jazz ? (
        <Screen shot={rl} frame={frame} x={X} y={Y} w={SW} h={SH} label="rhythm lab · live, 24 hours a day · 13 years of playlists"
                cam={[{ f: 0, cy: fromTop(rl, SW, SH, 150), zoom: 1 }, { f: a.jazz, cy: fromTop(rl, SW, SH, 420), zoom: 1.12 }]} />
      ) : frame < a.id - 4 ? (
        <Screen shot={jazz} frame={frame} x={X} y={Y} w={SW} h={SH} shadow={C.blue} label="one jazz · programmed by style"
                cam={[{ f: a.jazz, cy: fromTop(jazz, SW, SH, 150), zoom: 1.05 }, { f: a.id, cy: fromTop(jazz, SW, SH, 330), zoom: 1.12 }]} />
      ) : frame < a.ask ? (
        <Screen shot={rl} frame={frame} x={X} y={Y} w={SW} h={SH} label="the playlist · every host break shows its words and its source"
                cam={[{ f: a.id, cy: fromTop(rl, SW, SH, 420), zoom: 1.12 }, { f: a.brk - 4, cy: fromTop(rl, SW, SH, 420), zoom: 1.12 },
                      { f: a.brk + 22, cx: brk.x + brk.w / 2, cy: brk.y + brk.h / 2, zoom: 1.75 }]}
                rings={[{ mark: brk, at: a.brk + 24, pad: 8, label: "host break · with its source" }]} />
      ) : frame < a.meeting ? (
        <MeetingAsk p={p} a={a} frame={frame} />
      ) : frame < a.never ? (
        <Screen shot={meet} frame={frame} x={X} y={Y} w={SW} h={SH} shadow={C.yellow} label="the music meeting · every add, with Jev’s probability and reason"
                cam={[{ f: a.meeting, cx: 860, cy: fromTop(meet, SW, SH, dec.y - 40, 1.3), zoom: 1.3 }, { f: a.never, cx: 860, cy: fromTop(meet, SW, SH, dec.y + 520, 1.3), zoom: 1.3 }]}
                rings={adds.map((m, i) => ({ mark: m, at: a.meeting + 16 + i * 8, until: a.meeting + 16 + i * 8 + 40, pad: 4, color: C.red }))} />
      ) : (
        <Screen shot={how} frame={frame} x={X} y={Y} w={SW} h={SH} shadow={C.red} label="the hour clocks · rotation and rules decide the order"
                cam={[{ f: a.never, ...center(clocks), zoom: 1.25 }, { f: a.never + 90, ...center(clocks), zoom: 1.4 }]} />
      )}
      {idOn ? (  // the station ID, loud
        <AbsoluteFill style={{ backgroundColor: "rgba(17,18,20,0.9)", opacity: fade(frame, a.id - 4, 5), padding: "190px 150px" }}>
          <Tag text="rhythm lab · station id, as aired" color={C.red} />
          <Spoken caps={p.clips.idtease.caps} frame={frame - a.id} size={150} color={C.white} hot={C.yellow} style={{ marginTop: 40 }} />
          <Bars wav={p.clips.idtease.wav} frame={frame - a.id} color={C.white} alt={C.yellow} style={{ position: "absolute", left: 150, right: 150, bottom: 170, height: 150 }} />
        </AbsoluteFill>
      ) : null}
      {frame >= a.meeting + 6 && frame < a.never ? (
        <div style={{ position: "absolute", right: 130, top: 170, background: C.ink, color: C.white, padding: "18px 34px 22px", boxShadow: `12px 12px 0 ${C.red}`,
                      scale: pop(frame, a.meeting + 6), transformOrigin: "100% 0" }}>
          <div style={{ fontFamily: black, fontSize: 170, lineHeight: 1, color: C.yellow }}>{n}</div>
          <div style={{ fontFamily: geo, fontWeight: 800, fontSize: 32, letterSpacing: "0.06em" }}>records added by Jev</div>
        </div>
      ) : null}
      {frame >= a.never ? (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 150, background: C.ink, padding: "26px 120px 30px",
                      translate: `0px ${interpolate(frame, [a.never, a.never + 10], [200, 0], { ...clamp, easing: OUT })}px` }}>
          <Spoken caps={never} frame={frame - a.meeting} size={84} color={C.white} hot={C.yellow} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// ---- 6. The Table --------------------------------------------------------------------------------------------------
export const Table: React.FC<SceneProps> = ({ p, sp }) => {
  const frame = useCurrentFrame(), a = sp.at;
  const show = p.shots.tableshow, ep = p.shots.table;
  const claim = p.clips.claim, split = claim.caps.findIndex((c) => /jev/i.test(c.text));
  const claimCaps = claim.caps.slice(0, split), uncle = frame >= a.theories && frame < a.claim, ring = frame >= a.ruling;
  const pct = Math.round(interpolate(frame, [a.pct, a.pct + 22], [0, p.facts.ruling], { ...clamp, easing: OUT }));
  const R = 150, CIRC = 2 * Math.PI * R;
  const side = (on: boolean, color: string, left: number): React.CSSProperties => ({
    position: "absolute", left, top: 40, width: W / 2, height: H - 40, background: color, opacity: on ? 1 : 0.28, padding: "150px 90px" });
  const verdict = findMark(ep, "heads", /verdict|record/i);
  if (frame < a.theories - 4) {
    return (
      <AbsoluteFill style={{ backgroundColor: C.paper }}>
        <Screen shot={show} frame={frame} x={X} y={Y} w={SW} h={SH} shadow={C.blue} label="shows · the table · a new episode every morning"
                cam={[{ f: 0, cy: fromTop(show, SW, SH, 150), zoom: 1.05 }, { f: a.theories, cy: fromTop(show, SW, SH, 190), zoom: 1.2 }]} />
      </AbsoluteFill>
    );
  }
  if (frame >= a.vo2 - 2) {
    return (
      <AbsoluteFill style={{ backgroundColor: C.paper }}>
        <Screen shot={ep} frame={frame} x={X} y={Y} w={SW} h={SH} shadow={C.red} label="the episode’s page · every claim, every ruling, the season record"
                cam={[{ f: a.vo2, cy: fromTop(ep, SW, SH, 150), zoom: 1.05 }, { f: a.vo2 + f(5500), cy: Math.max(verdict.y, fromTop(ep, SW, SH, 150)), zoom: 1.25 }]} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ backgroundColor: C.dark }}>
      <div style={side(!uncle, C.blue, 0)}>
        <div style={{ fontFamily: black, fontSize: 64, color: C.white, letterSpacing: "0.02em" }}>THE ANCHOR</div>
        <div style={{ fontFamily: geo, fontWeight: 800, fontSize: 30, color: C.yellow, letterSpacing: "0.14em" }}>has sources</div>
        {frame >= a.claim ? <Spoken caps={claimCaps} frame={frame - a.claim} size={62} color={C.white} hot={C.yellow} font={geo} style={{ marginTop: 50, fontWeight: 800, lineHeight: 1.18 }} /> : null}
        {frame >= a.claim && !ring ? <Bars wav={claim.wav} frame={frame - a.claim} color={C.white} alt={C.yellow} style={{ position: "absolute", left: 90, right: 90, bottom: 190, height: 110 }} /> : null}
      </div>
      <div style={side(uncle, C.red, W / 2)}>
        <div style={{ fontFamily: black, fontSize: 64, color: C.white, letterSpacing: "0.02em" }}>THE UNCLE</div>
        <div style={{ fontFamily: geo, fontWeight: 800, fontSize: 30, color: C.yellow, letterSpacing: "0.14em" }}>has theories</div>
        {uncle ? <Spoken caps={p.clips.theories.caps} frame={frame - a.theories} size={130} color={C.white} hot={C.yellow} style={{ marginTop: 60 }} /> : null}
        {uncle ? <Bars wav={p.clips.theories.wav} frame={frame - a.theories} color={C.white} alt={C.yellow} style={{ position: "absolute", left: 90, right: 90, bottom: 190, height: 110 }} /> : null}
      </div>
      <Tag text="the table · nov 27 · two synthetic voices, one thread, Jev keeps score" style={{ position: "absolute", left: 90, top: 76 }} />
      {ring ? (  // Jev's ruling lands between them
        <div style={{ position: "absolute", left: (W * 3) / 4 - 250, top: H / 2 - 210, width: 500, height: 500, borderRadius: "50%", background: C.paper, border: `8px solid ${C.ink}`,
                      boxShadow: `14px 14px 0 ${C.ink}`, scale: pop(frame, a.ruling, 10), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <svg width={500} height={500} viewBox="0 0 500 500" style={{ position: "absolute", inset: -8, rotate: "-90deg" }}>
            <circle cx="250" cy="250" r={R + 60} fill="none" stroke={C.yellow} strokeWidth="26" strokeDasharray={`${(2 * Math.PI * (R + 60) * pct) / 100} ${CIRC * 3}`} />
          </svg>
          <div style={{ fontFamily: geo, fontWeight: 800, fontSize: 30, letterSpacing: "0.16em", color: C.redText }}>JEV’S RULING</div>
          <div style={{ fontFamily: black, fontSize: 170, lineHeight: 1, color: C.ink, opacity: frame >= a.pct ? 1 : 0 }}>{pct}%</div>
          <div style={{ fontFamily: geo, fontWeight: 800, fontSize: 36, color: C.ink2, opacity: frame >= a.pct ? 1 : 0 }}>likely true</div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// ---- 7. The end card -----------------------------------------------------------------------------------------------
const CONNECTORS = ["Apify", "TypeSafe AI · Jev", "Ollama Cloud", "Pinecone", "Box", "Google Gemini", "Tigris", "Deepgram"];
export const EndCard: React.FC<SceneProps> = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: C.paper }}>
      <Shapes frame={frame} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 18, paddingBottom: 40 }}>
        <div style={{ scale: pop(frame, 2, 9) }}><IdBlock size={120} /></div>
        <div style={{ fontFamily: black, fontSize: 104, color: C.ink, lineHeight: 1.05, textAlign: "center", marginTop: 22, ...rise(frame, 12, 50) }}>One station. One listener.</div>
        <div style={{ fontFamily: mono, fontSize: 40, color: C.ink, background: C.card, border: `4px solid ${C.ink}`, boxShadow: `8px 8px 0 ${C.ink}`, padding: "10px 26px", marginTop: 12, ...rise(frame, 22) }}>
          patient-mountain-3400.fly.storage.tigris.dev
        </div>
        <div style={{ fontFamily: geo, fontWeight: 800, fontSize: 44, color: C.redText, marginTop: 14, ...rise(frame, 30) }}>Runs on a Fly.io Sprite · @flydotio</div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center", maxWidth: 1500, marginTop: 10 }}>
          {CONNECTORS.map((c, i) => (
            <div key={c} style={{ fontFamily: geo, fontWeight: 800, fontSize: 28, border: `3px solid ${C.ink}`, background: C.card, padding: "6px 16px", scale: pop(frame, 40 + i * 3) }}>{c}</div>
          ))}
        </div>
        <div style={{ fontFamily: geo, fontWeight: 500, fontSize: 30, color: C.ink2, marginTop: 22, textAlign: "center", lineHeight: 1.35, background: C.paper, padding: "10px 24px", ...rise(frame, 66) }}>
          Every voice in this video is synthetic, including the narrator. Machine-edited from public posts.<br />
          Built by Tarik Moody for Fly.io Hacksgiving, November 2026. Every screen is a capture of the live site.
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
