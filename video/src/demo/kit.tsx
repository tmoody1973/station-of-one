// The demo video's shared pieces: a viewer for the live captures (scroll, zoom, ring), captions, the chapter strip, bars.
import { useMemo } from "react";
import { createTikTokStyleCaptions } from "@remotion/captions";
import { useWindowedAudioData, visualizeAudio } from "@remotion/media-utils";
import { Easing, Img, interpolate, staticFile } from "remotion";
import type { Cap, Cue, Mark, Plan, Shot } from "./data";
import { C, FPS, H, OUT, W, black, clamp, geo, mono } from "./theme";

export const pop = (frame: number, at: number, damping = 12) =>
  String(interpolate(frame, [at, at + 18], [0, 1], { ...clamp, easing: Easing.spring({ damping }), output: "perceptual-scale" }));
export const fade = (frame: number, at: number, len = 8) => interpolate(frame, [at, at + len], [0, 1], clamp);
export const rise = (frame: number, at: number, by = 40) =>
  ({ opacity: fade(frame, at), translate: `0px ${interpolate(frame, [at, at + 14], [by, 0], { ...clamp, easing: OUT })}px` });

// ---- The capture viewer ----------------------------------------------------------------------------------------
export type Key = { f: number; cx?: number; cy: number; zoom: number };  // page point (CSS px) at the frame's centre
export type RingSpec = { mark: Mark; at: number; until?: number; color?: string; pad?: number; label?: string };

/** The centre-y that shows the page from `y` down at this zoom. */
export const fromTop = (shot: Shot, w: number, h: number, y: number, zoom = 1) => y + (h - 8) / (((w - 8) / shot.w) * zoom) / 2;
export const center = (m: Mark) => ({ cx: m.x + m.w / 2, cy: m.y + m.h / 2 });
/** The camera that fits a mark's width in the frame, with the mark's top at the top. */
export const fitTop = (shot: Shot, m: Mark, w: number, h: number, pad = 16, bezel = 4): { cx: number; cy: number; zoom: number } => {
  const iw = w - 2 * bezel, ih = h - 2 * bezel, zoom = iw / (m.w + 2 * pad) / (iw / shot.w), s = (iw / shot.w) * zoom;
  return { cx: m.x + m.w / 2, cy: m.y - pad + ih / (2 * s), zoom };
};

export const Screen: React.FC<{
  shot: Shot; frame: number; x: number; y: number; w: number; h: number; cam: Key[]; rings?: RingSpec[]; label?: string;
  radius?: number; bezel?: number; shadow?: string;
}> = ({ shot, frame, x, y, w, h, cam, rings = [], label, radius = 0, bezel = 4, shadow = C.ink }) => {
  const fs = cam.map((k) => k.f);
  const at = (pick: (k: Key) => number) => (cam.length === 1 ? pick(cam[0]) : interpolate(frame, fs, cam.map(pick), { ...clamp, easing: Easing.bezier(0.45, 0, 0.2, 1) }));
  const iw = w - 2 * bezel, ih = h - 2 * bezel;  // the page shows inside the border
  const zoom = at((k) => k.zoom), s = (iw / shot.w) * zoom;
  const left = Math.min(0, Math.max(iw - shot.w * s, iw / 2 - at((k) => k.cx ?? shot.w / 2) * s));
  const top = Math.min(0, Math.max(ih - shot.h * s, ih / 2 - at((k) => k.cy) * s));
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", border: `${bezel}px solid ${C.ink}`, borderRadius: radius,
                    boxShadow: `12px 12px 0 ${shadow}`, background: C.paper }}>
        <div style={{ position: "absolute", left, top, width: shot.w, height: shot.h, scale: String(s), transformOrigin: "0 0" }}>
          {shot.tiles.map((t) => (
            <Img key={t.src} src={staticFile(t.src)} style={{ position: "absolute", left: 0, top: t.y, width: shot.w, height: t.h }} />
          ))}
          {rings.filter((r) => frame >= r.at && (r.until === undefined || frame < r.until)).map((r, i) => {
            const pad = r.pad ?? 8, line = 5 / s;
            return (
              <div key={i} style={{ position: "absolute", left: r.mark.x - pad, top: r.mark.y - pad, width: r.mark.w + 2 * pad, height: r.mark.h + 2 * pad,
                                    border: `${line}px solid ${r.color ?? C.red}`, boxShadow: `${line}px ${line}px 0 ${C.ink}`,
                                    scale: String(interpolate(frame, [r.at, r.at + 10], [1.25, 1], { ...clamp, easing: OUT })), opacity: fade(frame, r.at, 5) }}>
                {r.label ? (
                  <span style={{ position: "absolute", left: -line, bottom: "100%", background: r.color ?? C.red, color: C.white, fontFamily: geo, fontWeight: 800,
                                 fontSize: 22 / s, padding: `${4 / s}px ${10 / s}px`, whiteSpace: "nowrap", letterSpacing: "0.04em" }}>{r.label}</span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      {label ? <Tag text={label} style={{ position: "absolute", left: -4, top: -44 }} /> : null}
    </div>
  );
};

// ---- Small parts -----------------------------------------------------------------------------------------------
export const Tag: React.FC<{ text: string; color?: string; style?: React.CSSProperties }> = ({ text, color = C.ink, style }) => (
  <div style={{ display: "inline-block", background: color, color: color === C.yellow ? C.ink : C.white, fontFamily: geo, fontWeight: 800, fontSize: 24,
                letterSpacing: "0.12em", textTransform: "lowercase", padding: "6px 14px", whiteSpace: "nowrap", ...style }}>{text}</div>
);

/** Big type that arrives word by word, each word when it is spoken. */
export const Spoken: React.FC<{ caps: Cap[]; frame: number; size: number; color?: string; hot?: string; font?: string; style?: React.CSSProperties }> =
  ({ caps, frame, size, color = C.ink, hot = C.red, font = black, style }) => (
    <div style={{ fontFamily: font, fontSize: size, lineHeight: 1.08, color, letterSpacing: "-0.01em", ...style }}>
      {caps.map((c, i) => {
        const a = Math.round((c.startMs / 1000) * FPS), b = Math.round((c.endMs / 1000) * FPS);
        return (
          <span key={i} style={{ display: "inline-block", marginRight: "0.26em", opacity: fade(frame, a - 1, 4), color: frame >= a && frame < b + 3 ? hot : color,
                                 translate: `0px ${interpolate(frame, [a - 1, a + 7], [size * 0.3, 0], { ...clamp, easing: OUT })}px` }}>{c.text.trim()}</span>
        );
      })}
    </div>
  );

/** Bars driven by the real audio (frame counted from the clip's start). */
export const Bars: React.FC<{ wav: string; frame: number; color?: string; alt?: string; style?: React.CSSProperties; n?: number }> =
  ({ wav, frame, color = C.ink, alt = C.red, style, n = 28 }) => {
    const { audioData, dataOffsetInSeconds } = useWindowedAudioData({ src: staticFile(wav), frame: Math.max(0, frame), fps: FPS, windowInSeconds: 10 });
    if (!audioData || frame < 0) return <div style={style} />;
    const v = visualizeAudio({ fps: FPS, frame, audioData, numberOfSamples: 64, optimizeFor: "speed", dataOffsetInSeconds }).slice(1, n + 1);
    return (
      <div style={{ display: "flex", alignItems: "flex-end", gap: 8, ...style }}>
        {v.map((x, i) => <div key={i} style={{ flex: 1, height: `${Math.min(100, 6 + Math.sqrt(x) * 170)}%`, background: i % 4 === 0 ? alt : color }} />)}
      </div>
    );
  };

// ---- Captions: the words on screen for every line the scene does not draw itself --------------------------------
export const CaptionBar: React.FC<{ cues: Cue[]; frame: number }> = ({ cues, frame }) => {
  const cue = cues.find((c) => !c.big && c.kind !== "sting" && frame >= c.from && frame < c.from + c.frames + 8);
  const pages = useMemo(() => (cue ? createTikTokStyleCaptions({ captions: cue.caps, combineTokensWithinMilliseconds: 2400 }).pages : []), [cue]);
  if (!cue) return null;
  const ms = ((frame - cue.from) / FPS) * 1000;
  const page = [...pages].reverse().find((p) => p.startMs <= ms) ?? pages[0];
  if (!page || ms > (cue.caps[cue.caps.length - 1]?.endMs ?? 0) + 500) return null;  // nothing stale left on screen
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 34, display: "flex", flexDirection: "column", alignItems: "center", gap: 0 }}>
      {cue.clip.speaker ? <Tag text={cue.clip.speaker} color={C.red} style={{ fontSize: 20, marginBottom: -2 }} /> : null}
      <div style={{ background: C.ink, color: C.white, fontFamily: geo, fontWeight: 700, fontSize: 46, lineHeight: 1.2, padding: "10px 26px", maxWidth: 1500,
                    textAlign: "center", boxShadow: `8px 8px 0 ${cue.kind === "vo" ? C.yellow : C.red}` }}>
        {page.tokens.map((t) => (
          <span key={t.fromMs} style={{ color: t.fromMs <= ms && t.toMs > ms ? C.yellow : C.white }}>{t.text}</span>
        ))}
      </div>
    </div>
  );
};

// ---- The chapter strip: where we are in the video ---------------------------------------------------------------
const CHAPTERS: [string, string][] = [["news", "the news"], ["hour", "how an hour is made"], ["sprite", "the sprite"], ["music", "the music"], ["table", "the table"]];
export const Strip: React.FC<{ plan: Plan; frame: number }> = ({ plan, frame }) => {
  const first = plan.scenes.news.from, last = plan.scenes.end.from;
  if (frame < first || frame >= last) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 40, background: C.ink, display: "flex", alignItems: "stretch", opacity: fade(frame, first, 10) }}>
      {CHAPTERS.map(([k, label]) => {
        const s = plan.scenes[k], on = frame >= s.from && frame < s.from + s.frames;
        const done = interpolate(frame, [s.from, s.from + s.frames], [0, 100], clamp);
        return (
          <div key={k} style={{ flex: s.frames, position: "relative", borderRight: `2px solid ${C.dark}`, overflow: "hidden" }}>
            <div style={{ position: "absolute", inset: 0, width: `${done}%`, background: on ? C.red : "#3a3d44" }} />
            <span style={{ position: "relative", fontFamily: geo, fontWeight: 800, fontSize: 19, letterSpacing: "0.14em", textTransform: "lowercase",
                           color: on ? C.white : "#b8bcc4", lineHeight: "40px", paddingLeft: 16, whiteSpace: "nowrap" }}>{label}</span>
          </div>
        );
      })}
    </div>
  );
};

// ---- A Bauhaus wipe between scenes: a circle grows to cover the cut, then leaves ---------------------------------
export const Wipe: React.FC<{ frame: number; at: number; color: string; from?: "left" | "right" }> = ({ frame, at, color, from = "left" }) => {
  if (frame < at - 9 || frame > at + 12) return null;
  const r = frame < at ? interpolate(frame, [at - 9, at], [0, 1300], { ...clamp, easing: Easing.bezier(0.5, 0, 0.9, 0.6) })
                       : interpolate(frame, [at, at + 12], [1300, 0], { ...clamp, easing: Easing.bezier(0.1, 0.4, 0.5, 1) });
  const cx = frame < at ? (from === "left" ? 0 : W) : (from === "left" ? W : 0);
  return <div style={{ position: "absolute", left: cx - r, top: H / 2 - r, width: 2 * r, height: 2 * r, borderRadius: "50%", background: color }} />;
};

export const Shapes: React.FC<{ frame: number; opacity?: number }> = ({ frame, opacity = 1 }) => (
  <div style={{ position: "absolute", inset: 0, opacity, overflow: "hidden" }}>
    <div style={{ position: "absolute", right: -160, top: -180, width: 520, height: 520, borderRadius: "50%", background: C.red, scale: pop(frame, 2, 14) }} />
    <div style={{ position: "absolute", left: -170, bottom: -190, width: 360, height: 360, background: C.blue, rotate: "12deg", scale: pop(frame, 6, 14) }} />
    <div style={{ position: "absolute", right: 60, bottom: -130, width: 0, height: 0, borderLeft: "150px solid transparent", borderRight: "150px solid transparent",
                  borderBottom: `260px solid ${C.yellow}`, scale: pop(frame, 10, 14), transformOrigin: "50% 100%" }} />
  </div>
);

export const monoStyle: React.CSSProperties = { fontFamily: mono };
