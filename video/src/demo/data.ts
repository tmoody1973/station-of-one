// The demo video's data (public/demo/props.json, built by spikes/demo_assets.py) and its cue sheet:
// when every scene, narration line and station clip starts, worked out from the real audio lengths and word times.
import { FPS } from "./theme";

export type Cap = { text: string; startMs: number; endMs: number; timestampMs: number; confidence: number | null };
export type Clip = { src: string; wav: string; ms: number; caps: Cap[]; speaker: string; text?: string };
export type Mark = { x: number; y: number; w: number; h: number; text: string };
export type Shot = { w: number; h: number; dpr: number; path: string; tiles: { src: string; y: number; h: number }[];
                     bar?: { src: string; h: number }; marks: Record<string, Mark[]> };
export type Facts = {
  hourLabel: string; postsHour: number; airedHour: number; postsToday: number; airedToday: number; notAiredToday: number;
  decisions: number; buildTime: string; leadScore: number; leadHeadline: string; correctionsCalled: number; correctionsStill: number;
  meetingAdds: number; meetingRow: { title: string; artist: string; to: string; p: number; mark: Mark }; airedScores: number[]; steps: string[]; checkpoints: string[]; ruling: number; captured: string;
};
export type DemoProps = { voice: string; vo: Record<string, Clip>; clips: Record<string, Clip>; shots: Record<string, Shot>;
                          facts: Facts; bed: string | null };

export type Cue = { id: string; kind: "vo" | "clip" | "sting"; clip: Clip; from: number; frames: number; trimBefore: number;
                    caps: Cap[]; big: boolean };  // big: the scene draws this clip's words itself (no caption bar)
export type ScenePlan = { from: number; frames: number; at: Record<string, number> };  // at: frames inside the scene
export type Plan = { cues: Cue[]; scenes: Record<string, ScenePlan>; total: number };

export const f = (ms: number) => Math.round((ms / 1000) * FPS);
const GAP = 9;  // 0.3 s of air between two pieces of speech

/** The frame (from the clip's start) at which a word matching `re` is spoken. */
export const wordAt = (caps: Cap[], re: RegExp, fallbackMs = 0) => f(caps.find((c) => re.test(c.text))?.startMs ?? fallbackMs);

export function plan(p: DemoProps): Plan {
  const cues: Cue[] = [];
  const scenes: Record<string, ScenePlan> = {};
  let t = 0;  // the running frame of the whole video
  const say = (id: string, kind: Cue["kind"], clip: Clip, from: number, o: { trimMs?: number; untilMs?: number; big?: boolean } = {}) => {
    const trimMs = o.trimMs ?? 0, untilMs = o.untilMs ?? clip.ms;
    const caps = clip.caps.filter((c) => c.startMs >= trimMs - 40 && c.endMs <= untilMs + 40)
      .map((c) => ({ ...c, startMs: c.startMs - trimMs, endMs: c.endMs - trimMs, timestampMs: c.timestampMs - trimMs }));
    cues.push({ id, kind, clip, from, frames: f(untilMs - trimMs), trimBefore: f(trimMs), caps, big: o.big ?? false });
    return from + f(untilMs - trimMs);
  };
  const scene = (name: string, build: (at: Record<string, number>, s0: number) => number) => {
    const at: Record<string, number> = {};
    const end = build(at, t);
    scenes[name] = { from: t, frames: end - t, at };
    t = end;
  };

  scene("open", (at, s0) => {  // the sting, the ID block, the first line
    say("sting", "sting", p.clips.sting, s0);
    at.vo = f(1500);
    return say("open", "vo", p.vo.open, s0 + at.vo) + f(700);
  });

  scene("news", (at, s0) => {  // the real newscast open, the narrator, the lead's first sentence
    at.open = GAP;
    let e = say("newsOpen", "clip", p.clips.newsOpen, s0 + at.open, { big: true });
    at.vo = e - s0 + GAP;
    e = say("news", "vo", p.vo.news, s0 + at.vo);
    at.lead = e - s0 + GAP;
    e = say("newsLead", "clip", p.clips.newsLead, s0 + at.lead);
    at.end = e - s0;
    return e + f(600);
  });

  scene("hour", (at, s0) => {  // the control room, then the diagram synced to the words, then the real decision log
    const h = p.vo.hour, first = h.caps.findIndex((c) => /\.$/.test(c.text.trim()));
    const splitMs = Math.round((h.caps[first].endMs + h.caps[first + 1].startMs) / 2);
    at.vo = 12;
    let e = say("hour1", "vo", h, s0 + at.vo, { untilMs: splitMs });
    at.diagram = e - s0 + f(4200);  // the control room holds while its tiles and steps come in
    at.vo2 = at.diagram + f(1500);  // the Sprite wakes before "Apify"
    e = say("hour2", "vo", h, s0 + at.vo2, { trimMs: splitMs });
    const w = (re: RegExp) => at.vo2 - at.diagram + wordAt(h.caps, re) - f(splitMs);
    Object.assign(at, { apify: w(/apify/i), pinecone: w(/pinecone/i), jev: w(/jev/i), ollama: w(/ollama/i), gemini: w(/gemini/i),
                        tigris: w(/tigris/i), box: w(/box/i) });
    at.vo3 = e - s0 + GAP;
    e = say("keys", "vo", p.vo.keys, s0 + at.vo3);
    const neverMs = p.vo.keys.caps.find((c) => /never/i.test(c.text))?.startMs ?? p.vo.keys.ms;
    const keys = cues[cues.length - 1];  // from "never" on, the diagram's own band carries the words
    keys.caps = keys.caps.filter((c) => c.startMs < neverMs - 900);
    at.keys = at.vo3 - at.diagram + wordAt(p.vo.keys.caps, /api/i);
    at.never = at.vo3 - at.diagram + wordAt(p.vo.keys.caps, /never/i);
    at.proof = e - s0 + f(1700);  // the band holds, then the real log
    return s0 + at.proof + f(3600);
  });

  scene("sprite", (at, s0) => {  // the real checkpoint list, then Corrections
    at.vo = 15;
    const e = say("sprite", "vo", p.vo.sprite, s0 + at.vo);
    at.wake = at.vo + wordAt(p.vo.sprite.caps, /timer/i);
    at.checkpoint = at.vo + wordAt(p.vo.sprite.caps, /checkpoint/i);
    at.memory = at.vo + wordAt(p.vo.sprite.caps, /memory/i);
    return e + f(900);
  });

  scene("music", (at, s0) => {  // two stations, the ID, a break that cites its source, the meeting
    at.vo = 12;
    let e = say("music", "vo", p.vo.music, s0 + at.vo);
    at.jazz = at.vo + wordAt(p.vo.music.caps, /jazz/i) - 12;
    at.id = e - s0 + GAP;
    e = say("idtease", "clip", p.clips.idtease, s0 + at.id, { big: true });
    at.brk = e - s0 + GAP;
    e = say("brk", "clip", p.clips.brk, s0 + at.brk);
    at.ask = e - s0 + GAP;  // one real record through the meeting: the question, Jev's answer, the rule
    e = say("ask", "vo", p.vo.ask, s0 + at.ask);
    const w = (re: RegExp) => at.ask + wordAt(p.vo.ask.caps, re);
    Object.assign(at, { question: w(/question/i), answer: w(/probability/i), rule: w(/sixty|60/i), added: w(/adds/i) });
    at.meeting = e - s0 + GAP;
    e = say("meeting", "vo", p.vo.meeting, s0 + at.meeting);
    at.never = at.meeting + wordAt(p.vo.meeting.caps, /^\s*No\b/);
    return e + f(700);
  });

  scene("table", (at, s0) => {  // the show page, the Uncle, the Anchor's claim and Jev's ruling
    at.vo = 12;
    let e = say("table", "vo", p.vo.table, s0 + at.vo);
    at.theories = e - s0 + GAP;
    e = say("theories", "clip", p.clips.theories, s0 + at.theories, { big: true });
    at.claim = e - s0 + 6;
    e = say("claim", "clip", p.clips.claim, s0 + at.claim, { big: true });
    at.ruling = at.claim + wordAt(p.clips.claim.caps, /jev/i);
    at.pct = at.claim + wordAt(p.clips.claim.caps, /%/);
    at.vo2 = e - s0 + GAP;
    e = say("table2", "vo", p.vo.table2, s0 + at.vo2);
    return e + f(700);
  });

  scene("end", (at, s0) => {
    say("sting2", "sting", p.clips.sting, s0);
    at.vo = f(900);
    return Math.max(say("end", "vo", p.vo.end, s0 + at.vo, { big: true }) + f(2600), s0 + f(8000));
  });

  return { cues, scenes, total: t };
}
