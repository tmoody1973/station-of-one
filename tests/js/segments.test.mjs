// Plan B2 Task 5: a clock station's queue as segments to play in order. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { liveSegments, newsSrc, syncAction } = createRequire(import.meta.url)("../../templates/live.js");
const T0 = Date.parse("2026-11-27T22:00:00+00:00");
const at = (s) => new Date(T0 + s * 1000).toISOString().replace(".000Z", "+00:00");
const Q = [
  { starts_at: at(0), kind: "news", duration_ms: 165000 },
  { starts_at: at(165), kind: "id", audio_url: "/audio/radio/x/id.mp3", audio_ms: 6000, duration_ms: 8000 },
  { starts_at: at(173), kind: "song", song_id: "1", duration_ms: 240000 },
  { starts_at: at(413), kind: "song", song_id: "2", duration_ms: 240000 },
  { starts_at: at(653), kind: "break", audio_url: "/audio/radio/x/b.mp3", audio_ms: 24000, duration_ms: 25000 },
  { starts_at: at(678), kind: "song", song_id: "3", duration_ms: 200000 },
  { starts_at: at(878), kind: "break", duration_ms: 25000 },            // not voiced
  { starts_at: at(903), kind: "song", song_id: "4", duration_ms: 200000 },
];
const FRESH = { src: "/audio/2026-11-27T16.mp3", hour_local: "2026-11-27T16:00:00-06:00" };   // = T0

test("segments in order", () => {
  const s = liveSegments(Q, T0 + 10 * 1000);
  assert.deepEqual(s.map((x) => x.kind), ["news", "voice", "songs", "voice", "songs"]);
  assert.equal(s[0].src, undefined);                                   // the newscast is chosen when the slot comes, not at join
  assert.equal(s[0].offset, 10);
  assert.deepEqual(s[2].songIds, ["1", "2"]);
  assert.deepEqual(s[4].songIds, ["3", "4"]);                          // the unvoiced break between them is dropped
});

test("join mid-break", () => {
  const s = liveSegments(Q, T0 + (653 + 12) * 1000);
  assert.equal(s[0].kind, "voice");
  assert.equal(s[0].src, "/audio/radio/x/b.mp3");
  assert.equal(s[0].offset, 12);
  assert.deepEqual(s[1], { kind: "songs", songIds: ["3", "4"], startTime: 0, starts_at: at(678), last_at: at(903), gap_ms: 25000 });
});

test("join mid-song", () => {
  const s = liveSegments(Q, T0 + (413 + 30) * 1000);
  assert.deepEqual(s[0], { kind: "songs", songIds: ["2"], startTime: 30, starts_at: at(413), last_at: at(413) });
});

test("stale news is skipped", () => {  // review C1: only the newscast made for that slot's hour
  const slot = liveSegments(Q, T0 + 10 * 1000)[0];
  assert.equal(newsSrc(slot, FRESH), FRESH.src);
  assert.equal(newsSrc(slot, { src: "/audio/old.mp3", hour_local: "2026-11-27T15:00:00-06:00" }), null);   // last hour's
  assert.equal(newsSrc(slot, null), null);
  const next = { kind: "news", starts_at: at(3600), offset: 0 };
  assert.equal(newsSrc(next, FRESH), null);                            // tuned in at noon, the 1 pm slot never gets the noon news
});

// Clock sync (plan 2026-11-28-clock-sync, Task 2): at each boundary between segments, meet the clock.
const seg = (sec) => ({ kind: "songs", songIds: ["1"], startTime: 0, starts_at: at(sec) });

test("test_waits_a_few_seconds_when_early", () => {
  assert.deepEqual(syncAction(seg(100), T0 + 94 * 1000, 0), { kind: "wait", ms: 6000 });
});

test("test_seeks_in_when_late", () => {
  assert.deepEqual(syncAction(seg(100), T0 + 112 * 1000, 0), { kind: "seek", ms: 12000 });
  assert.equal(syncAction(seg(100), T0 + 100.2 * 1000, 0).kind, "play");  // on time
  assert.equal(syncAction(seg(100), T0 + 102 * 1000, 0).kind, "play");    // 2 s late is Apple's load time: never clip an intro
});

test("test_plays_through_leftover_near_a_fixed_point", () => {  // a break shorter than its slot: short pauses repay it (Tarik, 7:45 am)
  assert.deepEqual(syncAction(seg(100), T0 + 60 * 1000, 45000), { kind: "wait", ms: 4000 });   // 40 s early: 4 s now, the rest later
  assert.deepEqual(syncAction(seg(100), T0 + 97 * 1000, 45000), { kind: "wait", ms: 3000 });   // the last 3 s
  // the listener's skip (or a refused song) plays on: never repaid with quiet (freeMs)
  assert.deepEqual(syncAction(seg(100), T0 + 60 * 1000, 45000, 45000), { kind: "play", ms: 0 });
  assert.deepEqual(syncAction(seg(100), T0 + 60 * 1000, 45000, 38000), { kind: "wait", ms: 2000 });  // only the break's 2 s
  assert.equal(syncAction(seg(100), T0 + 60 * 1000, 30000).kind, "rejoin");  // more lead than the schedule left unfilled
});

test("test_rejoins_when_far_off", () => {  // Nov 28, 5:43 am: Kerala (6:30:08) played 47 minutes early
  assert.equal(syncAction(seg(47 * 60 + 100), T0 + 100 * 1000, 0).kind, "rejoin");
  assert.equal(syncAction(seg(100), T0 + 145 * 1000, 0).kind, "rejoin");  // 45 s late: rejoin rather than cut in
});

test("voice segments carry their planned slot", () => {
  const s = liveSegments(Q, T0 + 10 * 1000);
  assert.equal(s[1].ms, 8000);   // the ID: 6 s of audio in an 8 s slot
  assert.equal(s[3].ms, 25000);
});

test("an unvoiced slot's planned time is carried, so the player plays on instead of rejoining", () => {
  const s = liveSegments(Q, T0 + 10 * 1000);
  assert.equal(s[4].gap_ms, 25000);          // the unvoiced 25 s break inside the songs 3-4 block: it ends 25 s early
  assert.equal(s[2].gap_ms, undefined);      // nothing dropped there
});
