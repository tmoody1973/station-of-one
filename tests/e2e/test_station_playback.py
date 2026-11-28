"""Plan C Task 3: a clock station in the player bar, with a stand-in MusicKit (no Apple account needed).
Runs only with STATION_E2E=1, in system Chrome, against the test copy (spikes/shell_e2e_publish.py)."""
import json
import os
import time
from datetime import UTC, datetime, timedelta

import pytest

pytestmark = pytest.mark.skipif(os.environ.get("STATION_E2E") != "1", reason="end-to-end: set STATION_E2E=1")
BASE = os.environ.get("STATION_E2E_BASE", "https://patient-mountain-3400.fly.storage.tigris.dev/_checks/shell-e2e")
STUB = """
window.__mk = {calls: [], authorizeRejects: false, configureRejects: false, failSongs: [], authorized: false,
               authorizeDelayMs: 0, playBlocked: false, completeAfterQueue: false, noIsPlaying: false, queueFetches: 0};
(() => {
  const PS = {none: 0, loading: 1, playing: 2, paused: 3, stopped: 4, ended: 5, seeking: 6, waiting: 8, stalled: 9, completed: 10};
  const on = {};
  const inst = {
    queue: {items: []}, idx: 0, isPlaying: false, playbackState: 0, currentPlaybackTime: 0, currentPlaybackDuration: 240,
    get isAuthorized() { return __mk.authorized; },
    get nowPlayingItem() { const id = this.queue.items[this.idx]; return id ? {id, title: "Song " + id, artistName: "Artist " + id} : undefined; },
    async authorize() { __mk.calls.push(["authorize"]); await new Promise((r) => setTimeout(r, __mk.authorizeDelayMs));
                        if (__mk.authorizeRejects) throw new Error("declined"); __mk.authorized = true; return "t"; },
    async unauthorize() { __mk.calls.push(["unauthorize"]); __mk.authorized = false; },
    async _start() {
      const id = this.queue.items[this.idx];
      if (id === undefined) { this.isPlaying = false; this.playbackState = PS.completed; return; }
      if (__mk.failSongs.includes(id)) { this.isPlaying = false; throw new Error("unavailable " + id); }
      if (__mk.playBlocked) { __mk.playBlocked = false; this.isPlaying = false; const e = new Error("blocked"); e.name = "NotAllowedError"; throw e; }
      if (__mk.completeAfterQueue) { this.isPlaying = false; this.playbackState = PS.completed; return; }
      this.isPlaying = true; this.playbackState = PS.playing;
      (on.nowPlayingItemDidChange || []).forEach((f) => f({item: this.nowPlayingItem}));
    },
    async setQueue(o) { __mk.calls.push(["setQueue", o.songs, o.startTime]); this.queue = {items: [...o.songs]}; this.idx = 0;
                        this.currentPlaybackTime = o.startTime || 0; await this._start(); },
    async play() { __mk.calls.push(["play"]); this.isPlaying = true; this.playbackState = PS.playing; },
    pause() { __mk.calls.push(["pause"]); this.isPlaying = false; this.playbackState = PS.paused; },
    async skipToNextItem() { __mk.calls.push(["skip"]); this.idx += 1; this.currentPlaybackTime = 0; await this._start(); },
    addEventListener(n, f) { (on[n] = on[n] || []).push(f); },
  };
  const real = Object.getOwnPropertyDescriptor(inst, "isPlaying");
  Object.defineProperty(inst, "isPlaying", {get() { return __mk.noIsPlaying ? undefined : this._p; }, set(v) { this._p = v; }});
  inst._p = false;
  window.MusicKit = {PlaybackStates: PS, getInstance: () => inst,
    async configure(cfg) { __mk.calls.push(["configure", cfg.developerToken]); if (__mk.configureRejects) throw new Error("bad token"); return inst; }};
})();
"""
STATION = ('<button id="tune" data-play=\'{"kind": "station", "src": "/data/radio/test-station/queue.json", '
           '"title": "Test Station", "label": "Test Station · live"}\'>tune</button>')


def queue(offset_s=100):
    start = datetime.now(UTC) - timedelta(seconds=offset_s)
    items = [{"starts_at": (start + timedelta(seconds=240 * i)).isoformat(), "kind": "song", "song_id": f"s{i + 1}",
              "duration_ms": 240000, "title": f"T{i}", "artist": f"A{i}"} for i in range(6)]
    return {"station": "test-station", "items": items}


@pytest.fixture
def make_page():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", args=["--autoplay-policy=no-user-gesture-required"])

        def make(stub=True, token=True):
            pg = b.new_page(viewport={"width": 1280, "height": 900})
            pg.apple_requests = []
            pg.on("request", lambda r: pg.apple_requests.append(r.url) if "js-cdn.music.apple.com" in r.url else None)
            if stub:
                pg.add_init_script(STUB)
            pg.route("**/data/musickit.json", lambda route: route.fulfill(json={"developerToken": "stub", "app": {"name": "t", "build": "1"}})
                     if token else route.fulfill(status=404, body="no"))
            pg.route("**/test-station/queue.json", lambda route: (pg.evaluate("() => window.__mk && window.__mk.queueFetches++") if stub else None,
                                                                  route.fulfill(json=queue()))[1])
            pg.goto(f"{BASE}/index.html", wait_until="networkidle")
            pg.evaluate("() => { window.__marker = 1 }")
            pg.evaluate("h => document.querySelector('main').insertAdjacentHTML('beforeend', h)", STATION)
            return pg
        yield make
        b.close()


def calls(pg, name=None):
    c = pg.evaluate("() => window.__mk.calls")
    return [x for x in c if x[0] == name] if name else c


def tune(pg):
    pg.locator("#tune").click()
    pg.wait_for_function("() => window.__mk.calls.some(c => c[0] === 'setQueue') || document.getElementById('wone-msg').textContent", timeout=10000)


def test_station_joins_live(make_page):
    pg = make_page()
    tune(pg)
    names = [c[0] for c in calls(pg)]
    assert names.index("configure") < names.index("authorize") < names.index("setQueue")
    _, songs, start = calls(pg, "setQueue")[0]
    assert songs[0] == "s1" and abs(start - 100) <= 5 and songs[-1] == "s6"
    pg.wait_for_function("() => document.getElementById('wone-now').textContent.includes('Song s1')", timeout=5000)


def test_skip_and_back_to_live(make_page):
    pg = make_page()
    tune(pg)
    pg.locator("#wone-skip-song").click()
    pg.wait_for_function("() => window.__mk.calls.some(c => c[0] === 'skip')", timeout=5000)
    pg.locator("#wone-live").click()
    pg.wait_for_function("() => window.__mk.calls.filter(c => c[0] === 'setQueue').length === 2", timeout=5000)


def test_station_keeps_playing_across_pages(make_page):
    pg = make_page()
    tune(pg)
    for nav in ("Settings", "News"):
        before = pg.evaluate("() => location.pathname")
        pg.locator(f"header.site nav a:has-text('{nav}')").first.click()
        pg.wait_for_function(f"() => location.pathname !== {before!r}", timeout=10000)
        pg.wait_for_timeout(800)
    assert pg.evaluate("() => window.__marker") == 1 and len(calls(pg, "setQueue")) == 1
    assert pg.evaluate("() => MusicKit.getInstance().isPlaying") is True


def test_one_sound_at_a_time(make_page):  # Review Focus 3
    pg = make_page()
    tune(pg)
    pg.locator("main .btn-dark[data-play]").first.click()      # the newscast
    pg.wait_for_function("() => !document.getElementById('wone-audio').paused", timeout=15000)
    assert pg.evaluate("() => MusicKit.getInstance().isPlaying") is False
    pg.locator("#tune").click()                                  # back to the station
    pg.wait_for_function("() => MusicKit.getInstance().isPlaying", timeout=5000)
    assert pg.evaluate("() => document.getElementById('wone-audio').paused") is True


def test_declined_sign_in_keeps_previews(make_page):  # Review Focus 1
    pg = make_page()
    pg.evaluate("() => { window.__mk.authorizeRejects = true }")
    tune(pg)
    assert not calls(pg, "setQueue")
    assert "Apple Music subscription" in pg.locator("#wone-msg").inner_text()
    pg.locator("main .btn-dark[data-play]").first.click()      # our own audio still plays
    pg.wait_for_function("() => !document.getElementById('wone-audio').paused", timeout=15000)


def test_missing_token_fails_quietly(make_page):  # Review Focus 4
    pg = make_page(token=False)
    tune(pg)
    assert not calls(pg, "configure") and not calls(pg, "setQueue")
    assert "aren't available right now" in pg.locator("#wone-msg").inner_text()


def test_unavailable_songs_skip(make_page):  # Review Focus 5
    pg = make_page()
    pg.evaluate("() => { window.__mk.failSongs = ['s1'] }")
    tune(pg)
    pg.wait_for_function("() => document.getElementById('wone-now').textContent.includes('Song s2')", timeout=5000)
    pg2 = make_page()
    pg2.evaluate("() => { window.__mk.failSongs = ['s1', 's2', 's3', 's4'] }")
    tune(pg2)
    pg2.wait_for_function("() => document.getElementById('wone-msg').textContent.includes('available in your country')", timeout=5000)
    assert "subscription" in pg2.locator("#wone-msg").inner_text()


def test_musickit_not_loaded_until_tap(make_page):
    pg = make_page(stub=False)
    pg.wait_for_timeout(1000)
    assert pg.apple_requests == []


def test_connect_from_settings(make_page):
    pg = make_page()
    pg.locator("header.site nav a:has-text('Settings')").first.click()
    pg.wait_for_selector("main [data-apple='connect']", timeout=10000)
    pg.locator("main [data-apple='connect']").click()
    pg.wait_for_function("() => document.querySelector('[data-apple-status]').textContent.includes('Connected')", timeout=5000)
    assert calls(pg, "authorize")
    pg.locator("main [data-apple='disconnect']").click()
    pg.wait_for_function("() => document.querySelector('[data-apple-status]').textContent.includes('Not connected')", timeout=5000)
    assert calls(pg, "unauthorize")


def test_strip_name_box_tunes_in(make_page):
    pg = make_page()
    pg.wait_for_selector("#wone-strip .st-name:has-text('Rhythm Lab')", timeout=10000)
    pg.locator("#wone-strip .st-name", has_text="Rhythm Lab").click()
    pg.wait_for_function("() => window.__mk.calls.some(c => c[0] === 'setQueue')", timeout=10000)


def test_older_pages_keep_their_player(make_page):  # review C1: pages built before Plan C have no Skip/Back to live/msg
    pg = make_page()
    def strip(route):
        html = route.fetch().text()
        for el in ('<span class="msg" id="wone-msg" hidden></span>',):
            html = html.replace(el, "")
        import re as _re
        html = _re.sub(r'<button class="ctl station-only"[^>]*>[^<]*</button>', "", html)
        route.fulfill(body=html, headers={"content-type": "text/html"})
    pg.route("**/_checks/shell-e2e/index.html", strip)
    pg.goto(f"{BASE}/index.html", wait_until="networkidle")
    assert pg.evaluate("() => !!window.wone && !document.getElementById('wone-live')")
    pg.locator("main .btn-dark[data-play]").first.click()
    pg.wait_for_function("() => !document.getElementById('wone-audio').paused", timeout=15000)


def test_newscast_tapped_during_slow_sign_in_wins(make_page):  # review I2: never two sounds
    pg = make_page()
    pg.evaluate("() => { window.__mk.authorizeDelayMs = 2000 }")
    pg.locator("#tune").click()
    pg.wait_for_timeout(300)
    pg.locator("main .btn-dark[data-play]").first.click()
    pg.wait_for_timeout(3000)
    assert pg.evaluate("() => !document.getElementById('wone-audio').paused")
    assert not calls(pg, "setQueue") and pg.evaluate("() => MusicKit.getInstance().isPlaying") is not True


def test_blocked_play_asks_for_a_tap(make_page):  # review I3: a browser that refuses to start sound isn't a missing song
    pg = make_page()
    pg.evaluate("() => { window.__mk.playBlocked = true }")
    tune(pg)
    pg.wait_for_function("() => document.getElementById('wone-msg').textContent.includes('Tap ▶')", timeout=5000)
    assert not calls(pg, "skip")
    pg.locator("#wone-play").click()
    pg.wait_for_function("() => window.__mk.calls.some(c => c[0] === 'play')", timeout=5000)


def test_finished_queue_rejoins_once_without_repeats(make_page):  # review I4 (no hammering); I5 superseded by clock sync
    pg = make_page()
    pg.evaluate("() => { window.__mk.completeAfterQueue = true }")  # the block 'ends' at once: the player is ~20 minutes ahead
    tune(pg)
    pg.wait_for_timeout(3500)
    assert pg.evaluate("() => window.__mk.queueFetches") <= 3                 # tune, queue ran out, one rejoin: not twice a second
    # Clock sync (Tarik, Nov 28 5:47 am, "per-song sync"): when what comes next is far ahead of the clock, the player rejoins the
    # song on air at its live second (I5's "never back to what was heard" held before the player followed the clock)
    later = calls(pg, "setQueue")[1:]
    assert len(later) == 1 and later[0][2] >= 100  # exactly one rejoin, to the live second (not vacuous: review I3)


def test_pause_works_without_isplaying(make_page):  # review I6: isPlaying isn't in the confirmed API
    pg = make_page()
    pg.evaluate("() => { window.__mk.noIsPlaying = true }")
    tune(pg)
    pg.locator("#wone-play").click()
    pg.wait_for_function("() => window.__mk.calls.some(c => c[0] === 'pause')", timeout=5000)


def test_strip_follows_the_player(make_page):  # live-playlist Focus 1: the header names the song you hear
    pg = make_page()
    pg.route("**/data/radio/rhythm-lab/queue.json", lambda route: route.fulfill(json=queue()))
    pg.wait_for_selector("#wone-strip .st-name:has-text('Rhythm Lab')", timeout=10000)
    pg.locator("#wone-strip .st-name", has_text="Rhythm Lab").click()
    pg.wait_for_function("() => window.__mk.calls.some(c => c[0] === 'setQueue')", timeout=10000)
    pg.wait_for_function("""() => [...document.querySelectorAll('#wone-strip .st')].some(s =>
        s.textContent.includes('Rhythm Lab') && s.querySelector('.st-now').textContent.includes('Song s1'))""", timeout=5000)
    pg.locator("#wone-skip-song").click()
    pg.wait_for_function("""() => [...document.querySelectorAll('#wone-strip .st')].some(s =>
        s.textContent.includes('Rhythm Lab') && s.querySelector('.st-now').textContent.includes('Song s2'))""", timeout=5000)


def test_label_follows_the_song_even_without_an_event(make_page):  # Tarik, 5:04 pm: the bar named a song that wasn't playing
    pg = make_page()
    tune(pg)
    pg.wait_for_function("() => document.getElementById('wone-now').textContent.includes('Song s1')", timeout=5000)
    pg.evaluate("() => { MusicKit.getInstance().idx += 1 }")      # Apple moved on to the next song, and said nothing
    pg.wait_for_function("() => document.getElementById('wone-now').textContent.includes('Song s2')", timeout=3000)


def test_bar_and_strip_name_songs_the_same_way(make_page):  # one order everywhere: Artist · Title
    pg = make_page()
    tune(pg)
    pg.wait_for_function("() => document.getElementById('wone-now').textContent === 'Artist s1 · Song s1'", timeout=5000)


def _rhythm_lab(pg):
    pg.goto(f"{BASE}/radio/rhythm-lab/index.html", wait_until="networkidle")
    pg.evaluate("() => { window.__marker = 1 }")
    pg.wait_for_selector("main li.trk", state="attached", timeout=10000)   # the newest rows are later songs, hidden by design


def test_now_follows_the_clock_when_not_listening(make_page):  # live-playlist Focus 2
    pg = make_page()
    _rhythm_lab(pg)
    pg.wait_for_timeout(500)
    bad = pg.evaluate("""() => [...document.querySelectorAll('main li.trk')].filter(r => getComputedStyle(r).display !== 'none'
        && Date.parse(r.dataset.starts) > Date.now() && !r.classList.contains('next')).length""")
    assert bad == 0                                              # no later song shows, except an "Up next" during a break
    now = pg.evaluate("""() => { const r = document.querySelector('main li.trk.now');
        return r ? Date.parse(r.dataset.starts) <= Date.now() && Date.now() < Date.parse(r.dataset.ends) : 'none' }""")
    assert now in (True, "none")


def test_now_follows_the_player(make_page):  # live-playlist Focus 1: the page names the song you hear
    pg = make_page()
    _rhythm_lab(pg)
    pg.locator("main button:has-text('Listen live')").click()
    pg.wait_for_function("() => window.__mk.calls.some(c => c[0] === 'setQueue')", timeout=10000)
    pg.locator("#wone-skip-song").click()           # since B2 a block can be 1-2 songs: this may end it and start a break
    pg.wait_for_timeout(1500)
    s = pg.evaluate("""() => { const st = window.wone.state(), row = document.querySelector('main li.trk.now') || {dataset: {}};
        const item = MusicKit.getInstance().nowPlayingItem;
        return {inVoice: st.inVoice, playing: item ? String(item.id) : null, now: row.dataset.song, kind: row.dataset.kind}; }""")
    if s["inVoice"]:
        assert s["kind"] == "voice"                  # the break you hear is the row marked Now
    else:
        assert s["now"] == s["playing"]


HUB_NOW = "id => document.querySelector(`main [data-now-of='${id}']`).textContent"


def test_hub_listen_live_tunes_in(make_page):  # music hub plan, Task 2
    pg = make_page()
    pg.route("**/data/radio/rhythm-lab/queue.json", lambda route: route.fulfill(json=queue()))
    pg.goto(f"{BASE}/music/index.html", wait_until="networkidle")
    pg.locator("main #rhythm-lab button[data-play]").click()
    pg.wait_for_function("() => window.__mk.calls.some(c => c[0] === 'setQueue')", timeout=10000)


def test_hub_now_matches_strip(make_page):  # music hub Focus 1: the player is ahead of the clock
    pg = make_page()
    pg.route("**/data/radio/rhythm-lab/queue.json", lambda route: route.fulfill(json=queue()))
    pg.goto(f"{BASE}/music/index.html", wait_until="networkidle")
    pg.locator("main #rhythm-lab button[data-play]").click()
    pg.wait_for_function(f"() => ({HUB_NOW})('rhythm-lab').includes('Song s1')", timeout=8000)
    pg.locator("#wone-skip-song").click()
    pg.wait_for_function(f"() => ({HUB_NOW})('rhythm-lab').includes('Song s2')", timeout=8000)
    same = pg.evaluate("""() => [...document.querySelectorAll('#wone-strip .st')].every(s => {
        const card = [...document.querySelectorAll('main .stn')].find(c => c.querySelector('h2').textContent === s.querySelector('.nm').textContent);
        return !card || card.querySelector('[data-now-of]').textContent === s.querySelector('.st-now').textContent })""")
    assert same


def test_hub_now_after_swap(make_page):  # music hub Focus 5: reached by a page swap, not a load
    pg = make_page()
    pg.route("**/data/radio/rhythm-lab/queue.json", lambda route: route.fulfill(json=queue()))
    pg.wait_for_selector("#wone-strip .st-name:has-text('Rhythm Lab')", timeout=10000)
    pg.locator("#wone-strip .st-name", has_text="Rhythm Lab").click()
    pg.wait_for_function("() => window.__mk.calls.some(c => c[0] === 'setQueue')", timeout=10000)
    pg.locator("header.site nav a:has-text('Music')").click()
    pg.wait_for_function("() => location.pathname.endsWith('/music/index.html')", timeout=10000)
    assert pg.evaluate("() => window.__marker") == 1                      # a swap: the player kept going
    pg.wait_for_function(f"() => ({HUB_NOW})('rhythm-lab').includes('Song s1')", timeout=8000)



# --- Plan B2 Task 5: voice between songs -------------------------------------------------------------------------
def _wav(seconds):
    import io
    import wave
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(8000); w.writeframes(b"\x00\x00" * int(8000 * seconds))
    return buf.getvalue()


def voiced_queue(break_at_s=140, voiced=True, wav_s=0.6, start_ago_s=100, src="/voice-test.wav"):
    start = datetime.now(UTC) - timedelta(seconds=start_ago_s)
    t = lambda s: (start + timedelta(seconds=s)).isoformat()
    brk = {"starts_at": t(break_at_s), "kind": "break", "duration_ms": int(wav_s * 1000), "text": "That was s1."}
    if voiced:
        brk |= {"audio_url": src, "audio_ms": int(wav_s * 1000)}
    return {"station": "test-station", "items": [
        {"starts_at": t(0), "kind": "song", "song_id": "s1", "duration_ms": break_at_s * 1000},
        brk,
        {"starts_at": t(break_at_s + wav_s), "kind": "song", "song_id": "s2", "duration_ms": 240000},
        {"starts_at": t(break_at_s + wav_s + 240), "kind": "song", "song_id": "s3", "duration_ms": 240000}]}


def voiced_page(make_page, q, wav_s=0.6):
    pg = make_page()
    pg.route("**/test-station/queue.json", lambda route: route.fulfill(json=q))
    pg.route("**/voice-test.wav", lambda route: route.fulfill(body=_wav(wav_s), content_type="audio/wav"))
    return pg


VOICE = "() => window.wone.state && window.wone.state().inVoice && !window.wone.state().voicePaused"


def test_break_plays_between_songs(make_page):
    pg = voiced_page(make_page, voiced_queue())
    tune(pg)
    assert calls(pg, "setQueue")[0][1] == ["s1"]                      # the block before the break
    pg.locator("#wone-skip-song").click()                             # s1 ends
    pg.wait_for_function(VOICE, timeout=5000)
    pg.wait_for_function("() => window.__mk.calls.filter(c => c[0] === 'setQueue').length === 2", timeout=8000)
    assert calls(pg, "setQueue")[1][1] == ["s2", "s3"]                # after the break, the next block


def test_one_sound_at_a_time(make_page):  # B2 Focus 4: never our audio over a song
    pg = voiced_page(make_page, voiced_queue(), wav_s=3)
    tune(pg)
    pg.locator("#wone-skip-song").click()
    pg.wait_for_function(VOICE, timeout=5000)
    assert pg.evaluate("() => !MusicKit.getInstance().isPlaying")


def test_unvoiced_item_is_skipped(make_page):  # B2 Focus 3
    pg = voiced_page(make_page, voiced_queue(voiced=False))
    tune(pg)
    assert calls(pg, "setQueue")[0][1] == ["s1", "s2", "s3"]          # one block: nothing to play between


def test_join_mid_break(make_page):  # B2 Focus 4
    # a real file from the bucket (58 s newscast): seeking needs a server with range requests, which the stand-in WAV lacks
    pg = voiced_page(make_page, voiced_queue(break_at_s=97, wav_s=57, start_ago_s=100, src="/audio/2026-11-26T11.mp3"))
    pg.locator("#tune").click()                                        # tune() waits for Apple Music; here the voice comes first
    pg.wait_for_function(VOICE, timeout=8000)
    pg.wait_for_timeout(500)
    assert pg.evaluate("() => window.wone.state().voiceTime") >= 2.5 and calls(pg, "setQueue") == []   # joined 3 s in



def test_failed_voice_file_advances_once(make_page):  # review C2: a 404 on a break must not skip the next break over a song
    q = voiced_queue()
    t = lambda s: (datetime.fromisoformat(q["items"][0]["starts_at"]) + timedelta(seconds=s)).isoformat()
    q["items"][1]["audio_url"] = "/missing-voice.wav"
    q["items"] += [{"starts_at": t(400), "kind": "break", "audio_url": "/voice-test.wav", "audio_ms": 3000, "duration_ms": 3000, "text": "x"},
                   {"starts_at": t(403), "kind": "song", "song_id": "s4", "duration_ms": 240000}]
    pg = voiced_page(make_page, q, wav_s=3)
    pg.route("**/missing-voice.wav", lambda route: route.fulfill(status=404, body="no"))
    tune(pg)
    pg.locator("#wone-skip-song").click()                             # s1 ends; the break's file is missing
    pg.wait_for_function("() => window.__mk.calls.filter(c => c[0] === 'setQueue').length >= 2", timeout=8000)
    pg.wait_for_timeout(1500)
    st = pg.evaluate("() => window.wone.state()")
    assert calls(pg, "setQueue")[1][1] == ["s2", "s3"] and not st["inVoice"] and st["segments"] == 2   # advanced exactly once


def test_break_skipped_when_its_song_failed(make_page):  # Tarik, 11:37 pm: the break back-announced a song that never played
    q = voiced_queue()
    s1 = q["items"][0]
    q["items"].insert(1, {**s1, "song_id": "sX", "starts_at": (datetime.fromisoformat(s1["starts_at"]) + timedelta(seconds=120)).isoformat(),
                          "duration_ms": 20000})
    pg = voiced_page(make_page, q)
    pg.evaluate("() => { window.__mk.failSongs = ['sX'] }")
    tune(pg)
    assert calls(pg, "setQueue")[0][1] == ["s1", "sX"]
    pg.locator("#wone-skip-song").click()                             # s1 ends; sX won't play here
    pg.wait_for_function("() => window.__mk.calls.filter(c => c[0] === 'setQueue').length === 2", timeout=8000)
    assert calls(pg, "setQueue")[1][1] == ["s2", "s3"] and pg.evaluate("() => window.wone.state().voicesPlayed") == 0


def test_a_skipped_song_says_why(make_page):  # Tarik, 11:49 pm: show the reason instead of guessing
    pg = make_page()
    pg.route("**/test-station/queue.json", lambda route: route.fulfill(json=queue()))
    pg.evaluate("() => { window.__mk.failSongs = ['s2'] }")
    tune(pg)
    pg.locator("#wone-skip-song").click()                             # on to s2, which won't play here
    pg.wait_for_function("() => document.getElementById('wone-msg').textContent.includes('Skipped')", timeout=8000)
    msg = pg.locator("#wone-msg").text_content()
    assert "Song s2" in msg and "unavailable s2" in msg
    assert pg.evaluate("() => window.wone.state().lastSkip.title") == "Artist s2 · Song s2"


def _clock_queue(song_left_s):
    """One song on air now (started 100 s ago, ends in song_left_s), then a voiced break, then more songs."""
    now = datetime.now(UTC)
    song_ms = (100 + song_left_s) * 1000
    brk = now + timedelta(seconds=song_left_s)
    items = [{"starts_at": (now - timedelta(seconds=100)).isoformat(), "kind": "song", "song_id": "s1", "duration_ms": song_ms},
             {"starts_at": brk.isoformat(), "kind": "break", "audio_url": "/audio/radio/test-station/b.mp3", "audio_ms": 20000,
              "duration_ms": 20000, "text": "the break"},
             *[{"starts_at": (brk + timedelta(seconds=20 + 240 * i)).isoformat(), "kind": "song", "song_id": f"s{i + 2}",
                "duration_ms": 240000} for i in range(3)]]
    return {"station": "test-station", "items": items}, brk


def _clock_page(make_page, song_left_s):
    pg = make_page()
    q, brk = _clock_queue(song_left_s)
    pg.route("**/test-station/queue.json", lambda route: route.fulfill(json=q))  # the newest route wins
    pg.break_fetched = []
    pg.route("**/test-station/b.mp3", lambda route: (pg.break_fetched.append(time.time()), route.fulfill(status=404, body=""))[1])
    pg.evaluate("() => { window.__mk.completeAfterQueue = true }")  # the song block 'ends' at once: the player is early
    return pg, brk


def test_player_rejoins_the_clock(make_page):  # clock sync Review Focus 1: 10 minutes ahead -> the clock's song, never the early break
    pg, _ = _clock_page(make_page, 600)
    tune(pg)                                                           # the first block 'ends' at once
    pg.evaluate("() => { window.__mk.completeAfterQueue = false }")   # from here songs play normally
    pg.wait_for_function("() => window.__mk.calls.filter(c => c[0] === 'setQueue').length >= 2", timeout=8000)
    _, songs, start = calls(pg, "setQueue")[1]
    assert songs[0] == "s1" and start >= 100       # rejoined the song on air, at its live second
    assert not pg.break_fetched                    # the break due in 10 minutes never played early
    pg.wait_for_timeout(4000)
    assert len(calls(pg, "setQueue")) == 2 and pg.evaluate("() => window.__mk.queueFetches") <= 2  # no rejoin loop


def test_short_wait_then_play(make_page):  # clock sync Review Focus 2: a few seconds early -> a short wait, then on time
    pg, brk = _clock_page(make_page, 5)
    tune(pg)
    pg.wait_for_timeout(8000)
    assert pg.break_fetched, "the break played"
    early = brk.timestamp() - pg.break_fetched[0]
    assert -1.5 < early < 1.0, f"break started {early:.1f} s before its time"
    assert all(songs[0] != "s1" for _, songs, _ in calls(pg, "setQueue")[1:])  # no rejoin: on to the next block, never back



def test_a_refused_song_never_loops(make_page):  # review I1: rejoining onto the same refused song, every 3 s, in silence
    pg, _ = _clock_page(make_page, 240)
    pg.evaluate("() => { window.__mk.completeAfterQueue = false; window.__mk.failSongs = ['s1'] }")
    tune(pg)
    pg.wait_for_timeout(12000)
    songs = [c[1] for c in calls(pg, "setQueue")]
    assert sum(1 for s in songs if s[0] == "s1") == 1        # never back onto the refused song
    assert pg.evaluate("() => window.__mk.queueFetches") <= 1  # no rejoin fetches
    assert songs[-1][0] == "s2"                              # played on, with short pauses
