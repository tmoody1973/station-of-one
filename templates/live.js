// ONE 1.0 FM: what's live on a clock station (Plan C). Given the station's published queue and the time now,
// the song on air and every song after it, plus how many seconds into the first one to start.
// Spoken items (IDs, breaks, news) are left out: in Plan C the stream is songs only (voice comes in Plan B2).
(function (root) {
  function liveStart(items, nowMs) {
    const songs = (items || [])
      .filter((it) => it.kind === "song" && it.song_id)
      .map((it) => ({ id: String(it.song_id), start: Date.parse(it.starts_at), end: Date.parse(it.starts_at) + (it.duration_ms || 0) }))
      .filter((s) => !Number.isNaN(s.start))
      .sort((a, b) => a.start - b.start);
    const live = songs.filter((s) => s.end > nowMs);
    if (!live.length) return { songIds: [], startTime: 0 };
    return { songIds: live.map((s) => s.id), startTime: Math.max(0, Math.floor((nowMs - live[0].start) / 1000)) };
  }
  // Plan B2: the whole queue as segments to play in order: a block of songs goes to Apple Music, a voiced item
  // (ID, tease, break) or the newscast plays in our own audio between blocks. Unvoiced items are dropped. A news slot
  // carries no audio: the player asks newsSrc() when the slot comes (review C1). The first segment carries the offset
  // into it, if joined late.
  const NEWS_MATCH_MS = 10 * 60 * 1000;
  function newsSrc(seg, newscast) {  // the newscast made for this slot's hour, or nothing (never last hour's)
    if (!newscast || !newscast.src || !newscast.hour_local) return null;
    return Math.abs(Date.parse(newscast.hour_local) - Date.parse(seg.starts_at)) < NEWS_MATCH_MS ? newscast.src : null;
  }
  function liveSegments(items, nowMs) {
    const list = (items || []).map((it) => ({ it, start: Date.parse(it.starts_at) }))
      .filter((x) => !Number.isNaN(x.start)).sort((a, b) => a.start - b.start);
    const segs = [];
    for (const { it, start } of list) {
      const ms = it.kind === "song" ? it.duration_ms || 0 : it.audio_ms || it.duration_ms || 0;
      if (start + ms <= nowMs) continue;  // already over
      const offset = segs.length ? 0 : Math.max(0, Math.floor((nowMs - start) / 1000));
      if (it.kind === "song") {
        if (!it.song_id) continue;
        const last = segs[segs.length - 1];
        if (last && last.kind === "songs") { last.songIds.push(String(it.song_id)); last.last_at = it.starts_at; }
        else segs.push({ kind: "songs", songIds: [String(it.song_id)], startTime: offset, starts_at: it.starts_at, last_at: it.starts_at });
      } else if (it.kind === "news") {
        segs.push({ kind: "news", offset, starts_at: it.starts_at, ms: it.duration_ms || 0 });
      } else if (it.audio_url) {
        segs.push({ kind: "voice", src: it.audio_url, offset, starts_at: it.starts_at, text: it.text || "", item: it.kind,
                    ms: it.duration_ms || 0 });  // the planned slot: clock sync counts time the audio left unfilled
      } else if (segs.length) {  // unvoiced: dropped, but its planned time ends the segment before it early (clock sync)
        const last = segs[segs.length - 1];
        last.gap_ms = (last.gap_ms || 0) + (it.duration_ms || 0);
      }
    }
    return segs;
  }
  // Clock sync (Tarik, Nov 28 5:47 am: "per-song sync"; 7:45 am: catch up with short pauses): at each boundary between
  // segments, how to meet the clock. lead > 0: the player is early. Lead the schedule left unfilled (a break shorter than its
  // slot, an unvoiced slot; slackMs, kept by the player) is repaid in pauses of at most 4 s, a few seconds at each boundary;
  // the listener's own skips and refused songs (freeMs) play on and are never repaid with quiet; other lead under 10 s is waited out exactly. Late by under 2.5 s (Apple's load time) plays as is; under 30 s,
  // starts that far in. Anything else rejoins live (the 47-minutes-early case). Never acts inside a playing segment.
  const WAIT_MS = 10000, CATCHUP_MS = 4000, LATE_OK_MS = 2500, SEEK_MS = 30000, ON_TIME_MS = 500;
  function syncAction(seg, nowMs, slackMs = 0, freeMs = 0) {  // freeMs: the part of slackMs that plays on (skips, refused songs)
    const lead = Date.parse(seg.starts_at) - nowMs;
    if (Number.isNaN(lead) || (lead < ON_TIME_MS && -lead < LATE_OK_MS)) return { kind: "play", ms: 0 };
    if (lead > 0) {
      if (lead <= slackMs) {
        const repay = Math.min(lead - Math.min(lead, freeMs), CATCHUP_MS);
        return repay >= ON_TIME_MS ? { kind: "wait", ms: repay } : { kind: "play", ms: 0 };
      }
      return lead < WAIT_MS ? { kind: "wait", ms: lead } : { kind: "rejoin", ms: lead };
    }
    return -lead < SEEK_MS ? { kind: "seek", ms: -lead } : { kind: "rejoin", ms: -lead };
  }
  const api = { liveStart, liveSegments, newsSrc, syncAction };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.woneLive = api;
})(typeof window !== "undefined" ? window : globalThis);
