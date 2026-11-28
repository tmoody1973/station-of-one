# Thursday checks

Prove these before writing the implementation plan. Each is a small spike with a script
in `spikes/`. Record the result and anything surprising under each item.

1. **Jev answers from the Sprite.**
   Get an early-access key at console.typesafe.ai, add the TypeSafe AI connector, and send
   one typed question through the gateway. Note the real request and response shape and
   update `config/jev_questions.json` mapping notes.
   Result: **PASS** (Nov 26, 16:13 UTC). Spike `spikes/check1_jev.py`.
   - Gateway base: `https://api.sprites.dev/v1/gateway/typesafe/<connection_id>` (read from
     `GET /v1/gateway/list` → `connections[].gateway_base_url`; never hard-code the id).
     No auth header. Connector's own snippet also says SDKs work with
     `TYPESAFE_BASE_URL=<gateway base>` and any placeholder `TYPESAFE_API_KEY`.
   - `GET /v1/models` → 200, `{"models":[{"name":"jev-latest",...,"release_date":"2026-10-22..."},{"name":"jev-preview",...}]}`.
   - `POST /v1/systemone` → **200 in 0.21 s**, 760 input / 163 output tokens (≈ $0.00003).
     Request: `{"model":"jev-latest","state":{"post":{...},"earlier_posts":[{...}]},"questions":{...}}`
     with all seven questions in one call (6 per-post + seconds). Response (abridged):
     ```json
     {"model": "jev-1.14.0",
      "answers": {
        "matter_week":    {"type": "noul", "noul": 0.48},
        "new_or_reaction":{"type": "choice", "choice": "new_information", "confidence": 0.14,
                           "probabilities": {"new_information": 0.57, "reaction": 0.43}},
        "part":           {"type": "choice", "choice": "story", "confidence": 0.83,
                           "probabilities": {"lead": 0.01, "story": 0.87, "overheard": 0.05, "none": 0.07}},
        "primary_source": {"type": "noul", "noul": 0.61},
        "same_story":     {"type": "noul", "noul": 0.98},
        "private_harm":   {"type": "noul", "noul": 0.08},
        "seconds":        {"type": "score", "score": 0.92, "confidence": 0.77,
                           "legend": {"0": "A one-line mention", "1": "...", "2": "...", "3": "..."},
                           "probabilities": {"0": 0.16, "1": 0.79, "2": 0.03, "3": 0.02}}},
      "usage": {"input_tokens": 760, "output_tokens": 163}}
     ```
   - Confirms the docs: Noul has no `confidence`; `model` comes back versioned (`jev-1.14.0`);
     score is a float over described levels (0.92 of 0–3 → 28 s when mapped to 20–45).
   - No rate-limit headers came back. Rate limits still unknown.
   - Mapping for `config/jev_questions.json`: probability and yes/no → `noul`; choices →
     `choice` with `criteria` as `{name: description}`; seconds → `score` with 4 described
     levels mapped in code. Same-story uses a backticked path (`` `earlier_posts[0]` ``).

2. **Gemini two-speaker voice works through a connector.**
   Confirm the Google Gemini connector forwards the text-to-speech models. If it does not,
   use the Custom API connector. Save one two-speaker clip. Note the audio format returned
   and whether word timestamps are available (assumed: no).
   Result: **PASS for `generateContent`; Interactions API blocked.** Spike `spikes/check2_gemini_tts.py`.
   - `POST <gateway>/v1beta/models/gemini-3.8-flash-tts:generateContent` with
     `multiSpeakerVoiceConfig` (Host = Charon, Reporter = Kore), three turns each carrying
     `"speech_metadata": {"speaker": ..., "style": "calm, dry, unhurried"}` → **200 in 6.0 s**.
   - Response: `candidates[0].content.parts[0].inlineData` with **`mimeType: "audio/wav"`**;
     decoded bytes start `RIFF`: **24,000 Hz, mono, 16-bit, 16.86 s**, 816,988 bytes
     (response JSON 1.09 MB). `usageMetadata`: 53 text tokens in, **422 audio tokens out**
     (≈ 25/s), `serviceTier: "standard"`. Other keys: `modelVersion`, `responseId`.
   - `POST <gateway>/v1beta/interactions` → **403 `{"error":"endpoint is not supported by the
     Google Gemini connector"}`**. Designed voices (`voice_...`) are documented only on that
     endpoint, so they need either a test of `voice_...` on `generateContent` or the Custom
     API connector.
   - Connector snippet lists `generateContent`, `/v1beta/decisions` and `/v1beta/models`.
   - Word timestamps: none in the response (as assumed).
   - Listening test pending (Tarik): `spikes/output/check2_two_speaker.wav`. Confirm two
     distinct voices and that `<short pause>` was not read aloud.
   - **Pace (check 2b, Tarik: "why are the voices so slow"):** the check 2 clip ran ~110 wpm
     because every turn carried `style: "calm, dry, unhurried"` (from
     `config/preferences.example.json`). Spike `spikes/check2b_voice_pace.py`, same 48-word
     newscast paragraph, single speaker (`speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName`):

     | Voice | Style | Length | Pace |
     | --- | --- | --- | --- |
     | Charon | (none) | 17.3 s | 167 wpm |
     | Charon | brisk, warm, conversational news read | 14.6 s | 197 wpm |
     | Rasalgethi | same | 17.1 s | 169 wpm |
     | Iapetus | same | 17.0 s | 169 wpm |
     | Kore | same | 17.5 s | 164 wpm |
     | Alnilam | same | 15.4 s | 186 wpm |

     Removing "unhurried" fixes pace. Which voice sounds like a newscast is Tarik's ear test:
     clips in `spikes/output/voices/`. Cost ≈ $0.03.
   - **Voices chosen by ear (Tarik, Nov 26): host Kore, reporter Charon, style "brisk, warm,
     conversational news read".** Written to `config/preferences.example.json`. Two-speaker
     re-test with a newscast-style lead: 200 in 7.8 s, 25.53 s WAV,
     `spikes/output/check2_two_speaker_kore_charon.wav`. **Listening test passed (Tarik:
     "sounds great").**
   - **File copy gotcha:** `sprite exec ... cat <file> > local` failed twice (0-byte file;
     `Error: cannot resume output at byte 0: earliest retained byte is 1167612`). Exec output
     is buffered for reconnection and large binary output can be lost. **Use
     `sprite file pull -s brave-indigo-lion <remote> <local>`** (worked, byte-exact). The build
     never copies to a laptop, but anything scripted from outside should use `file pull/push`.

3. **Apify covers the chosen sources.**
   Pick three source types for the weekend. For each, name the Actor, run it once, and
   record cost per run and time to finish. Thirteen runs a day must be affordable.
   Result: **PASS with a changed call pattern.** Spike `spikes/check3_apify.py`. Spend $0.064.
   - **`run-sync-get-dataset-items` is refused by the connector** (403 `endpoint is not
     supported by the Apify connector`, no charge). The run-log endpoint is refused too.
     Working flow (matches the connector's snippet):
     `POST <gateway>/v2/actors/<user>~<actor>/runs?timeout=240&maxTotalChargeUsd=0.25`
     (body = Actor input) → 201 `{"data":{"id", "status", "defaultDatasetId", "options":{...}}}`;
     `GET /v2/actor-runs/<id>?waitForFinish=60` → `data.status`; `GET /v2/datasets/<id>/items?clean=1`
     → JSON array. `options` echoed `maxTotalChargeUsd: 0.25, isMaxTotalChargeUsdSetByUser: true`,
     so the cap passes through. `usageTotalUsd` and `chargedEventCounts` on the run object.

     | Source | Actor | Time | Items (last 2 h) | Charged | ≈ 13 runs/day |
     | --- | --- | --- | --- | --- | --- |
     | Hacker News | `constructive_calm~hacker-news-scraper` (topstories, comments depth 1) | 5.8 s | 7 stories, 43 comments | $0.049 (start fee charged 4×, $0.04) | ~$0.64 |
     | Reddit | `automation-lab~reddit-scraper` (r/LocalLLaMA new, 2 comments/post) | 9.7 s | 4 posts, 5 comments | $0.011 | ~$0.15 per subreddit |
     | RSS | `santamaria-automations~rss-feed-reader` | 3.2 s | 2 (hnrss.org) | $0.003 | ~$0.04 per feed set |

   - **Reddit `.rss` feeds fail through Apify: HTTP 404 (first attempt 429).** The RSS route
     works for real RSS (hnrss.org worked) but cannot replace the Reddit Actor.
   - Fields: HN items have `by, title, url, hnUrl, score, descendants, createdAt, text,
     comments[]`. Reddit posts have `author, title, selfText, url, permalink, score,
     numComments, upvoteRatio, createdAt, subreddit`. RSS items have `item_title,
     item_link, item_author, item_published, item_text`, no engagement.
   - Recommended weekend set: **Hacker News Actor, Reddit Actor, RSS Actor** (local news and
     newsletter feeds). Estimated ~$1/day at these volumes, so the $5 free credit lasts about
     4–5 days, enough for Sunday if volumes stay similar. The HN start fee dominates: fewer
     HN runs or a different HN Actor would cut it.
   - **Budget (decided Nov 26, Tarik):** Apify Starter plan on Friday. Core set RSS + HN +
     Reddit ≈ $1.67/day at 13 runs. Inferred, untested: start fees are charged once per GB of
     run memory (HN 4096 MB → 4×, RSS 128 MB → 1×, Reddit 512 MB → 1×), so `memory=1024` on
     the HN run should cut it to ~$0.25/day. Usage and limits endpoints are refused by the
     connector (403); check balance in the Apify console.
   - **Round 2 (16:23 UTC, $0.134):** Tarik asked about more sources, including Google News.
     RSS candidates were first fetched directly (free): 24 of 28 return dated items; failed:
     insideradio.com/rss (429), wuwm.com/rss (404), jsonline.com/rss (402, paywall),
     radiomilwaukee.org/feed (404). Bluesky handles checked via `public.api.bsky.app`
     `app.bsky.actor.getProfile`.

     | Source | Actor | Time | Items | Charged | ≈ 13 runs/day |
     | --- | --- | --- | --- | --- | --- |
     | Bluesky, 7 accounts (simonwillison.net, github.com, theverge.com, niemanlab.org, current.org, urbanmilwaukee.com, wisconsinexaminer.com) | `blueskyscraper~bluesky-posts-scraper` | 3.2 s | 24 posts (today) | $0.026 | ~$0.10 with `monitoringStoreName` dedupe |
     | Google News, query "artificial intelligence", last 2 h | `lhotanova~google-news-scraper` | 30.1 s | 10 | $0.058 (start charged 4×) | ~$0.75 per query |
     | RSS, 21 verified feeds + 3 Google News RSS searches | `santamaria-automations~rss-feed-reader` | 6.6 s | 59 (last 2 h) | $0.049 (24 feeds × $0.002) | ~$0.64 |

     - Bluesky items carry `text, url, handle, displayName, createdAt, likeCount, replyCount,
       quoteCount, externalLink, links, authorFollowersCount, isReply, isRepost`. Most
       accounts are outlets that also have RSS, so Bluesky mostly adds engagement counts and
       individual voices.
     - Google News items: `title, link` (**resolved publisher URL**), `source, sourceUrl,
       publishedAt, image, rssLink, loadedUrl`. A broad query returns low-quality outlets
       (first item: an opinion piece from goachronicle.com). Google News RSS through the RSS
       Actor is far cheaper but its links are `news.google.com/rss/articles/CBM...` redirects.
     - RSS is the cheapest per item and carries the primary sources. Feed list is in
       `spikes/check3_apify.py` (`rss_full`).

4. **The Sprite can run the heavy tools.**
   ffmpeg joins two clips and writes MP3 chapters. A headless browser renders one frame.
   Both within the Free plan's limits.
   Result: **PASS.** Spike `spikes/check4_heavy_tools.sh`, run 16:14 UTC.
   - `apt-get install ffmpeg`: 60 s → **ffmpeg 8.0.1-3ubuntu2**.
   - Two 24 kHz mono WAVs → concat demuxer + hand-written FFMETADATA (TIMEBASE=1/1000) +
     one-pass `loudnorm=I=-16:TP=-1.5:LRA=11` + `-ar 44100 -ac 1 -c:a libmp3lame -b:a 64k
     -id3v2_version 3` → **0.2 s**. `ffprobe -show_chapters`: chapter 0 = 0–3.000 s, chapter
     1 = 3.000–7.500 s, titles intact. File starts `ID3`, contains `CTOC` and 2 `CHAP` frames.
   - `uv pip install playwright` + `playwright install --with-deps chromium`: 26 s →
     **Playwright 1.65.2**; one 1080x1920 frame rendered in **1.6 s**.
   - Disk after: 1.5 GB used of 99 GB (Chromium cache 700 MB).
   - **Remotion for the vertical video: PASS** (Tarik approved the tool, Nov 26). Spike
     `spikes/check4b_remotion.sh`: `npx create-video@latest --yes --blank --no-tailwind`,
     `npx remotion add @remotion/media`, `npx remotion browser ensure`, then
     `npx remotion render Reel out/reel.mp4`. Remotion **4.0.547**. Scaffold + install 22 s,
     browser 5 s, **render of 45 s at 1080x1920, 30 fps (1,350 frames): 33.3 s.** Output
     H.264 + AAC, 45.01 s, 2.2 MB; audio is the check 2 Gemini WAV via `<Audio>` from
     `@remotion/media`. Disk 651 MB for the project. Captions used placeholder timing; real
     word timing (Deepgram) is untested. Sample: `spikes/output/check4b_reel.mp4`.
   - Remotion license: free for an individual, including commercial use, and for
     organizations of up to 3 people (remotion.dev/docs/license/faq). Fine for a personal
     entry; an entry made under an organization larger than 3 would need a Company License
     ("Automators" for scheduled renders).
   Sprite facts (`sprite exec`, Nov 26 15:57 UTC): Ubuntu 26.04.1 LTS,
   x86_64, 8 CPUs, ~15 GiB RAM reported, 99 GB free disk, sudo works. Installed: Python 3.13.17,
   pip 26.3, uv 0.13.7, Node 24.22.1, sqlite 3.46.1, Claude Code 2.1.319, Codex CLI 0.167.0,
   Gemini CLI 0.67.0. **Not installed: ffmpeg, ffprobe, any Chromium/Chrome, crontab.**
   Spike written: `spikes/check4_heavy_tools.sh` (apt ffmpeg; join two 24 kHz WAVs; loudnorm;
   mono MP3 with FFMETADATA chapters; verify CHAP/CTOC; Playwright 1.64 Chromium renders a
   1080x1920 frame).

5. **Something can wake the Sprite on the hour.**
   Find out whether a scheduled job inside a sleeping Sprite fires, or whether an outside
   trigger must call it. Also confirm the preinstalled coding agent can run headless.
   Result: **Partly answered.**
   - Docs: no scheduler in Sprites (RESEARCH-NOTES §4.1, §7.3).
   - Spike `spikes/check5_ticker.sh`: detached `nohup setsid` loop appending a timestamp
     every 30 s, started 15:58:18 UTC, then no commands sent. Read back at 16:00:54: **six
     lines, exactly 30 s apart, no gaps; process alive.** A background process kept the
     Sprite awake, which the docs' activity list doesn't mention. `sprite info` said `cold` at
     15:59:01, between two ticks, so the status field was wrong or stale at that moment.
     Implication: an in-Sprite timer can fire, but only by keeping the Sprite awake (billing).
     Full run: **30 ticks 15:58:18 → 16:12:48, no gap over 30 s** (one outside command at
     16:01:29). Loop stopped itself at 16:13:29. Cost of an always-awake idle Sprite not
     measured (usage API not yet read).
   - Coding agent: `claude` 2.1.319 installed, `bypassPermissions` preset in
     `~/.claude/settings.json`, **no credentials and no `ANTHROPIC_*` env set.** Headless use
     needs a credential. Spike written: `spikes/check5_station_manager.sh` (Anthropic
     connector + `ANTHROPIC_BASE_URL` = gateway, placeholder `ANTHROPIC_AUTH_TOKEN`, per
     code.claude.com/docs/en/llm-gateway-connect).
   - **Coding agent headless: PASS.** With the Anthropic connector, a raw
     `POST <gateway>/v1/messages` (no auth header) → 200. `ANTHROPIC_BASE_URL=<gateway base>`
     plus a placeholder `ANTHROPIC_AUTH_TOKEN`, then `claude -p "..." --model claude-haiku-5-5
     --output-format json` → `"result": "station manager online"`, `is_error: false`, 3.2 s,
     $0.0026. The gateway replaces the placeholder with the stored key.
   - Gateway listing from inside the Sprite (`GET /v1/gateway/list`): 57 providers available,
     including typesafe, gemini, ollama, apify, pinecone, box, tigris, deepgram, anthropic;
     **0 connections.** Listing entries carry only `provider`, `display_name`, `description`,
     `default_scopes`; no request examples until a connector exists.

6. **Backfill for Corrections.**
   Scrape posts from a week ago for one beat, score them with Jev today, and store the
   predictions. This gives real results to grade by Sunday.
   Result: **Scraped and scored; grading not done yet.** Spike `spikes/check6_backfill.py`, 16:20 UTC.
   - Apify HN Actor, `mode: "search"`, `searchQuery: "AI"` (required in search mode),
     `searchTags: ["story"]`, Nov 19 00:00–24:00 Central (`dateFromUnix`/`dateToUnix`),
     `minScore: 20`, `maxItems: 60` → **19 stories in 3.1 s, $0.0436.**
   - Jev, 5 questions per story (same-story skipped), 19 calls in 5.1 s, 12,824 input tokens
     (≈ $0.0005), all `jev-1.14.0`. Stored on the Sprite in `~/spikes/check6/backfill.db`:
     `posts` (id, source, beat, author, title, url, text, points, comments, created_at,
     scraped_at) and `decisions` (post_id, question_id, answer_type, value, probability,
     confidence, raw, model, asked_at), one row per answer.
   - **Calibration finding: `matter_week` ranged 0.32–0.62, median 0.40. No story reached
     0.70.** (Check 1's real release announcement scored 0.48.) At the spec's starting
     threshold nothing airs, and Corrections ("how the 70%+ calls turned out") has no calls
     to grade.
   - **`private_harm` median 0.17; 7 of 19 at or above 0.20.** The top three are real
     (0.86 an executive's spouse named in a smuggling case; 0.67 a named Air Force officer in
     solitary; 0.57 a user contacted by the FBI). The 0.20–0.33 band is generic tech
     discussion ("Ask HN: Where do you see Software in 5 years?" 0.33, "AI Overworks People"
     0.24). The 0.20 cut drops 37% of this sample.
   - `part`: 15 story, 3 none, 1 overheard, 0 lead. `new_or_reaction`: 12 new, 7 reaction.
   - Still to do: the follow-up scrape and the `still_discussed` question, which can run any
     time now, since the posts are already a week old.

## Not verified by research

Status after the Nov 26 spikes:
- Jev pricing: documented ($0.042 per million input tokens, output free). Rate limits still
  unknown; no rate-limit headers came back through the gateway.
- Gateway URL pattern with no Authorization header: **confirmed** for TypeSafe, Gemini,
  Anthropic and Apify. Each connector's `gateway_base_url` comes from `GET /v1/gateway/list`.
- Gemini TTS price: Google's page says free tier free, paid $9 per million audio tokens
  through Dec 31, 2026. Measured 422 audio tokens for 16.9 s (25/s).

Original notes:

- Jev pricing and rate limits on the connector.
- Whether the gateway URL pattern is `https://api.sprites.dev/v1/gateway/<provider>/<connection_id>/<path>`
  with no Authorization header. This came from a docs search snippet. Confirm on the
  connector's detail page.
- Gemini TTS price. A third-party summary says $9 per million audio tokens through
  Dec 31, 2026, at 25 tokens per second. Another says free through year end.

## Friday checks (during the build)

7. **Ollama Cloud through the gateway** (plan Task 8, step 1), Nov 26 17:4x UTC.
   - Connector snippet lists `POST <gateway>/api/chat`, `POST <gateway>/v1/chat/completions`,
     `GET <gateway>/api/tags`; example model `gpt-oss:120b`, `"stream": false`.
   - `POST /api/chat` with `{"model":"gemma4:31b","messages":[...],"stream":false,"think":false}` →
     **402 `{"error":"Add usage credits or subscribe and save up to 66%: https://ollama.com/plans"}`**.
     The gateway forwards correctly; the Ollama account has no credits. No free cloud usage.
   - After Tarik added credits: same request → **200 in 0.6 s**, `{"model":"gemma4:31b","message":{"role":"assistant","content":"..."},"done":true,"done_reason":"stop","total_duration":250502667,"prompt_eval_count":24,"eval_count":30}`. **PASS.**

### 8. Tigris publishing (Nov 26, Task 14)

- Connector: `PUT <tigris gateway>/<bucket>/<key>` with `Content-Type` and `Cache-Control` → HTTP 200; `/_sprites/verify` → `credential_verified: true`. No Tigris key on the Sprite.
- Bucket `patient-mountain-3400` was private (public GET 403, per-object `x-amz-acl: public-read` ignored); Tarik made it public.
- Public reads keep both headers (`text/plain; charset=utf-8` + `max-age=60`; `audio/mpeg` + `public, max-age=31536000, immutable`). `curl -r 0-99` on the MP3 → **HTTP 206**, `Content-Range: bytes 0-99/1722088`.
- Host: `https://patient-mountain-3400.t3.tigrisfiles.io` works from the Sprite but this Mac cannot connect to it (HTTP 000); `https://patient-mountain-3400.fly.storage.tigris.dev` works from both, so that is the public base in `config/preferences.json`.
- Real run: 7 newscasts (11 am–5 pm) published; all 19 links on the public front page → 200 with the right type. iPhone 13 emulation (Playwright on the Sprite): chapter tap seeks to 108.8 s and plays, no console errors.

### 9. Box archive (Nov 26, Task 15)

- Connector `box` (allow_all). `GET /2.0/users/me` → 200. No Box key on the Sprite.
- `POST /2.0/folders` → 201; same name again → **409** `item_name_in_use` with the existing id in `context_info.conflicts` (a list for folders).
- Upload routing: `POST <box gateway>/upload/files/content`, multipart with `attributes` first → 201 (1 KB `probe.txt`, left in "Station of One archive").
- Real run: `Station of One archive/2026-11-26/2026-11-26T17.zip` (1.7 MB: newscast.json, chapters.json, scripts.json, rundown.json, run_log.json, newscast.mp3, decisions.jsonl with 305 Jev answers) in 2.3 s. A second run got 409 (`conflicts` is one object for files) and uploaded a new version to the same file id. `GET /files/<id>/versions` returned no count, so the version history itself is unverified.

### 10. Hourly trigger path and full build (Nov 26, Task 18)

- `POST https://api.sprites.dev/v1/sprites/brave-indigo-lion/exec?cmd=bash&cmd=/home/sprite/station/scripts/start_build.sh&cmd=--hour&cmd=2026-11-26T18` (sent with `sprite api`, Tarik's CLI login) → HTTP 200 `build started`, returned immediately; the build kept running after the HTTP call ended.
- Build 2026-11-26T18: all 11 steps done in 199.8 s (scrape 154.9, judge 15.4, voice 18.8, assemble 3.5, publish 1.6, archive 1.7, finish 1.2). Public front page switched to the 6 pm newscast; public control room shows Publish and Archive; checkpoint `v5` "build 2026-11-26T18". The checkpoint did not visibly interrupt the build (finish is last).
- `sprite-env checkpoints` has no delete subcommand, so checkpoints accumulate (one per build).
- Still to measure: GitHub Actions' real start delay (needs the `SPRITES_TOKEN` repo secret).

### 11. Pinecone duplicates (Nov 26, Task 16)

- Connector `pinecone` (allow_all). The gateway speaks an older API version: a 2026-07 `POST /indexes` schema body → 422 "missing field `spec`". So: `POST /indexes/create-for-model` (header 2026-04) → 201, index `station-one`, llama-text-embed-v2, 1024 dims, field `text`; ready in ~5 s. (Tarik's existing `budget` index left untouched.)
- Records API through the gateway: `POST /indexes/station-one/records/namespaces/<ns>/upsert` (NDJSON) → 201; `.../search` → `result.hits[]._score`. Indexing lag: searched after 12 s.
- Probe: same story, other outlet 0.67; unrelated ≤ 0.12. Real data: ARTnews vs The Art Newspaper (Venice Biennale, the Nov 26 5 pm duplicate) 0.71; next unrelated art story 0.28. Threshold set to 0.50; Jev decides.
- Gotchas found on real data: one empty text rejects the whole upsert batch (now skipped); record ids must be ASCII (now SHA-1 of the post id, real id stored as `post_id`).
- Seeded 214 stories from the last 24 h in 3.3 s. Leftovers: namespace `probe` (3 test records) and some raw-id records from the failed first seed (ignored by search: no `post_id`).

### 12. Podcast feed (Nov 26, spec §9)

- `feed.xml` at the bucket root: `application/rss+xml`, one item (latest newscast), chapter times as plain text, synthetic/machine-edited statement, cover `cover.png` 3000×3000 (130 KB, original art).
- Found while checking: the public host served a **cached old copy** of a rebuilt hour's MP3 (2 pm: 1,414,470 bytes from 1:14 pm vs 1,294,307 rebuilt at 1:32 pm; `X-Tigris-Read-Source: cache`) because MP3s are cached as immutable. Fix: MP3 keys carry a content fingerprint (`audio/<id>-<sha1[:8]>.mp3`). After the fix the feed's enclosure length matches the served file exactly.
- Not yet checked: playing the feed in a real podcast app by URL (Tarik, on his phone).

### 13. Daily video (Nov 26, Task 19)

- Deepgram through the connector: `POST /v1/listen?model=nova-3&smart_format=true`, body = MP3 bytes, `Content-Type: audio/mpeg` → HTTP 200 in 0.3 s for a 36.5 s clip; 109 words with `start`/`end` seconds and `punctuated_word`.
- `python -m station video --day 2026-11-26` on the Sprite: pick (top aired story with a chapter ≥ 24 s) → ffmpeg cut → Deepgram → Remotion 4.0.547 render → upload. 55 s end to end. Output 45.0 s, 1080×1920, 30 fps, H.264 + AAC, 3.1 MB, public `video/2026-11-26.mp4` → 200 `video/mp4`.
- Frames checked (count-up, headline + highlighted captions, end card): text inside the safe area.
- Found: count-up showed the story hour's count (909), not the day's (fixed: day's max). Story pick was national politics filed under the Milwaukee beat (Wisconsin Examiner republishes national stories) — open question for Tarik.
- Hot-topic screen (Tarik, Nov 26: video skips elections, contested policy, religion, health): one Jev call over the top 10 candidates; AR-15 bans 0.97, veterans' abortion restrictions 0.96, birthright citizenship 0.96 skipped; deer-hunting story 0.18 used. Answers logged in `decisions` as `hot_topic`.
- Caption box overflowed the right edge (AbsoluteFill is 100% wide); now a plain positioned box. Re-render frames at 14/26/34 s wrap inside the frame.

## Table checks

### T1. Threads (Nov 26)
- 2026-11-26 (Central day): 24 threads with ≥ 6 comments, almost all Hacker News (comments capped at 40). Top by size: "Intel One Mono font", "Tell HN: Happy Thanksgiving", "1Password Security Incident", "The New York Times warns photographers not to update Photoshop over AI", "Moat: Your OpenRouter Replacement".

### T2. Topic pick (Nov 26)
- One Jev call over 24 threads, 1.8 s. Picked "Intel One Mono font" (dispute 0.65, low-stakes 0.95, hot topic 0.02). Next: NYT/Photoshop (0.71/0.67), Euro-Office (0.63/0.74). All 72 answers logged (`table_dispute`, `table_low_stakes`, `hot_topic`).

### T3. Claims (Nov 26)
- Ollama `deepseek-v4.1-flash`, first try both times (2.8 s, 2.6 s), 8 claims, ~230 words, every source id from the thread, no usernames.
- Draft 1 had the Anchor switch sides between claims; fixed by requiring `anchor_position`/`uncle_position` up front. Draft 2: Anchor "No (taste; Iosevka/JetBrains Mono legible)", Uncle "Yes (readable a size smaller)"; every claim stays on its side (read by Claude).

### T4. Referee (Nov 26)
- One Jev call, 1.0 s, 12 answers logged (`table_true`, `table_answered`). Round claims scored 0.68–0.80 true; answered 0.47–0.58. Verdict (code): Anchor 2.87, Uncle 2.67, Anchor wins. `table_episodes` row written; season record Anchor 1–0.

### T5. Script (Nov 26)
- Writer passes the delivery checks first try (1.7 s). Rulings, totals, winner, record, welcome and WNCL ID are code-written. Fixed: the writer's welcome repeated the question (now a code line). 381 words ≈ 2½–3 min, short of the spec's "about six minutes" — flagged to Tarik, not padded.

### T6. First episode (Nov 26)
- `python -m station table --day 2026-11-26`: 8 steps in 31 s (voice 15 s for 7 parts, Gemini Schedar/Gacrux, two-speaker). 2:32, 7 chapters, published (`table/2026-11-26/index.html`, audio 206), Box archived, front-page card and feed item live.
- Fresh draft + fresh ruling: Uncle 2.97 vs Anchor 2.90 (record Uncle 1–0). Shows the verdict follows Jev, not the writer.
- Writer delivery fell back twice because the "win" check caught ordinary uses ("details win people over", "the legibility win this font claims"); narrowed to debate-winner phrases; reasons now logged. Third run: delivery accepted, Uncle in character.
- Open: Tarik listens (`spikes/output/table_2026-11-26.mp3`). Wording to review: one claim relays a commenter's "psychotic devotion to legibility".

### 14. Hourly trigger, take two (Nov 26)
- GitHub Actions' schedule (`48 * * * *` UTC, active) fired **zero** times across the 1:48, 2:48 and 3:12 pm checks. Moved to a Cloudflare Worker Cron Trigger (`trigger/`, no public URL, token as a Worker secret).
- First Cloudflare run: build 2026-11-26T16 started **15:48:31 Central** (31 s after the minute), all 11 steps done by 15:50:30. Unattended.

### 15. Story images (Nov 27)
Spike `spikes/check15_story_images.py`, run on the Sprite.
- **Apify `apify~cheerio-scraper`** refused at first: `HTTP 403 full-permission-actor-not-approved` (the actor runs custom page code, so Apify asks the account owner to approve it). Tarik approved it in the Apify console. Rerun: 7 publisher links in **8.7 s for $0.0009**; **6 of 7 returned an `og:image`** (EFF, The Art Newspaper, BBC, Radio Ink, Milwaukee NNS, Urban Milwaukee); a personal blog had none.
- **Gemini `gemini-3.1-flash-image`** via `/v1beta/models/gemini-3.1-flash-image:generateContent`, `responseModalities: ["IMAGE"]`, `imageConfig: {aspectRatio: "16:9", imageSize: "1K"}`: one **JPEG, 1376×768, ~800 KB, 8.0 s**; 88 prompt tokens, 1,120 image tokens. Google's pricing page gives both **$0.034** and **$0.067** per 1K image for this model; at most ~65 a day that is $2.20–4.40.
- Dry run of the `story` step on a copy of run 2026-11-27T10 (before photos were approved): 19 s; 4 of 5 articles (84–110 words, attributed; one dropped after a retry for an unattributed paragraph); 5 illustrations, all abstract, no people or text.
- Assumption: the illustration prompt keeps people and text out. Held for 6 of 6 images so far; not guaranteed.
- **First live run, 11 am newscast (run 2026-11-27T11, by hand after a blocked code update):** story step 20.5 s; 4 of 5 articles (one dropped at 361 words, cap 350); 3 publisher photos (pressgazette.co.uk, completemusicupdate.com, theverge.com) and 2 illustrations; Apify $0.0004. All 5 story pages and every image return HTTP 200 from the bucket.
- **Found on the way:** the Sprite's `git pull` had been failing since ~10:15 because a hand-copied spike file blocked it, so the 10:48 build ran old code (no story step). `start_build.sh` only printed the failure to the trigger's reply; it now also writes it to `data/builds.log`.

### 16. Music picks (Nov 27)
Spike `spikes/check16_music_picks.py`, run on the Sprite. Starter sources chosen by Claude; Tarik can edit `music_picks` in preferences.
- **YouTube channel RSS** (`https://www.youtube.com/feeds/videos.xml?channel_id=…`) through the existing RSS reader actor: NPR Music, KEXP, COLORS → 44 items in **1.7 s, $0.0000**. `item_link` is `watch?v=<id>` or `shorts/<id>`; Shorts are vertical clips, mostly not music, and are left out.
- **Bandcamp label `/music` pages** through the Cheerio Scraper: each grid item is `li[data-item-id="album-<id>"]` with `p.title` and `.artist-override`. Stones Throw and Sub Pop: 6 albums each in **5.2 s, $0.0003**. **Warp's `/music` redirects to a single album page (no grid)**, so Warp was replaced by Ninja Tune (16 grid albums). The grid carries no release dates; labels list newest first.
- Embeds respond: `https://bandcamp.com/EmbeddedPlayer/album=<id>/…` HTTP 200; `https://www.youtube-nocookie.com/embed/<id>` HTTP 200. Playback in a browser not checked yet (Task 6).
- Timing (review note): `picks` runs after the 7 am newscast is published, so today's picks first appear with the 8 am page; until then the front page keeps yesterday's.
- **First live run (by hand, Nov 27 11:20 am):** 34 candidates, `jev-1.14.0`, picks: Patti Smith Tiny Desk (NPR Music, 0.87), Hermanos Gutiérrez live (KEXP, 0.76), Amon Tobin *Chaos Theory* reissue (Ninja Tune, 0.73). On the live https page: 0 players before a tap; after taps both YouTube players and the Bandcamp player load and play. The preview's YouTube "Error 153" was the file:// page sending no referrer.
- **Stale public copy of a re-published page (open, Nov 27):** the 10 am hour page was re-uploaded at 17:00 UTC (and again at ~17:20) with story links. The bucket returns the new file, and `curl -H "Cache-Control: no-cache"` on the public URL returns it too, but plain GETs on `fly.storage.tigris.dev` kept serving the 15:58 copy (Last-Modified unchanged) for 20+ minutes despite `max-age=60`. The front page `index.html` refreshes normally. It only matters when an already-published hour page is re-published; normal hours publish each page once.

### 17. Music station: Apple Music and UK jazz feeds (Nov 27)
Spike `spikes/check17_music_station.py`, run on the Sprite.
- **Apple Music API** through the `custom_api` connector `Apple Music` (`YlFQlsDQx9sk2cz9TI82Ng`): the token is signed on Tarik's Mac (`scripts/apple_music_token.py`, `scripts/apple_check.sh`). Setup took three tries: the dashboard's own test request said `:unreachable`; the first tokens were rejected (401); a token that Apple accepted directly (`--check`: HTTP 200) then also worked through the gateway. The connector keeps a `Bearer` header prefix.
- `GET /v1/catalog/us/search?term=…&types=songs,albums` for Nubya Garcia, Yussef Dayes, Kokoroko: all matched, each song with `durationInMillis`, `isrc`, `releaseDate`, `albumName`, `previews[0].url`, `url`, `artwork.url`; `/v1/catalog/us/albums/<id>/tracks` gives the tracklist (Odyssey 12, Black Classical Music 19). 3 searches + 2 album lookups in 7.6 s.
- One recording on two releases: Kokoroko "Abusey Junction" is on the 2018 *We Out Here* compilation and the 2019 EP with the same ISRC. The resolver should prefer the original.
- **Feeds through Apify (7 days):** UK Vibe 11, Bandcamp Daily 12, Brownswood 3 items; Jazz Views, Guardian jazz, Jazzwise and London Jazz News returned one empty item each and were left out. RSS run 64.9 s, $0.0010. **r/Jazz** through the subreddit actor: 52 posts and comments in 47 s, $0.041, including the weekly "New Music Crate" thread.
- **First live runs (Nov 27, ~12:40 pm, from a checkout of the branch on the Sprite):** run 1, 1 min 44 s: 93 feed items, 68 pieces of music found, 61 rated by Jev, only 2 above the 0.5 fit bar (the feeds mostly surface classic American jazz; the brief is new UK jazz). Tarik chose to add **seed tracks** (core artists from Apple Music, still rated by Jev). Run 2: 30 seed tracks rated, **10 in the 50-minute set** (Ezra Collective, Theon Cross, Shabaka, Nubya Garcia, Moses Boyd, Sons of Kemet, Kokoroko, Yussef Dayes, Joe Armon-Jones, Alfa Mist). Sampler live at `/radio/uk-jazz/`; in Chrome a tapped preview played Apple's 30 s clip, ended, and nothing else started.

### 19. Persistent player across pages (Nov 27)
Spike `spikes/check19_shell.py` (Playwright, system Chrome) against `_checks/shell/` in the bucket: three pages per approach sharing a player bar with a playing newscast MP3 and a YouTube (nocookie) embed whose `onload` counts loads. Start playback, click through 5 pages, Back, Back, Forward.
- **(a) Turbo 8.0.12, player marked `data-turbo-permanent`:** audio kept playing through all 9 moves (same element, time rising 1.9 → 12.9 s), but **the embed reloaded on every move (9 loads)**. Turbo moves permanent elements into the new page, and browsers reload a moved iframe.
- **(b) Swap only `<main>`** (~30 lines, `shell-b.js`): audio kept playing through all 9 moves **and the embed loaded once**. Titles, addresses and Back/Forward correct.
- Decision 010: approach (b).
- **Built (Nov 27, branch `site-shell`):** `tests/e2e/test_shell_nav.py`, 7 tests in system Chrome against a test copy (`spikes/shell_e2e_publish.py` → `_checks/shell-e2e/`) built from the 1 pm newscast: audio keeps playing across story, sampler and settings pages and Back/Back/Forward; the RSS feed and outside links are left to the browser; a page with no `<main>` falls back to a normal load; controls on a swapped-in page play through the bar at the right start; the station strip lists News and ONE Jazz. **7 passed.**
- **Live:** not yet checked (waits for the merge).

### 20. Rhythm Lab feeds and library match (Nov 27)
Spike `spikes/check20_feeds.py`: one run of the stations' Apify RSS actor (cap $0.10, reported $0.00) over the flagship's candidate feeds, last 14 days.
- **Returned items:** DJ Mag 25, The Quietus 25, Bandcamp Daily 24, Brownswood 4, Stones Throw 1 (its last post was Nov 20: alive, slow).
- **Dropped before the run:** XLR8R (last post May 24, 2026) and Fact (Sept 30, 2026), stale; The Vinyl Factory and Okayplayer feeds return 404. Checked by direct fetch of each feed's newest dates.
- **Library match** (tracks with 2+ plays, guest mixes excluded): 2,513 resolved, 266 held, 129 not on Apple Music. Resolved by tier: core 156, rotation 888, repeat 1,469 (660 last played 2023 or later). Category sizes in `config/stations/rhythm-lab.json` are set to hold these.
- Held and not-on-Apple tracks: private report on the Sprite, `data/library/held.csv` (`scripts/library_report.py`), never committed.
- Earlier today the 1:48 build's scrapes failed with Apify `HTTP 403 platform-feature-disabled` (Free plan's $5 used up). Tarik upgraded the plan at ~2:00 pm; this check's runs `SUCCEEDED`.

### 22. ONE Jazz: matching the jazz deep cuts, and Apple's new-release lookups (Nov 27)
- **Deep cuts** (`scripts/jazz_golive.py`, rehearsed on a database copy, 1 min 18 s): of the core jazz tracks not yet matched, 651 resolved, 16 held, 30 not on Apple Music. Playable core jazz: 948 (was 297). By style: contemporary 293, uk_jazz 181, spiritual_avant 152, jazz_funk_fusion 138, heritage 86, vocal 52, latin_brazilian_afro 46.
- **Apple Music API, live through the connector** (Nubya Garcia, id 1092350492): `search?types=artists` 200; `artists/{id}/view/latest-release` 200 ("Set It Free (feat. Richie) [musclecars Remix] - Single", 2026-11-13); `view/top-songs` 200; `view/full-albums` 200; `artists/{id}/albums` 200. Context7 (developer_apple_applemusicapi) documents the `/view/{name}` mechanism and the albums relationship; `latest-release` and `top-songs` were confirmed live, not in the fetched docs.

### 24. Plan B2: a real voicing rehearsal, and calibrating Jev's "beyond the facts" check (Nov 27, ~9:40 pm)
- **Rehearsal** (`/tmp/rehearsal-b2.db`, a copy; audio saved on the Sprite, nothing published): Rhythm Lab 7 spoken items voiced in 28 s, ONE Jazz 6 in 32 s, no errors; break MP3s 8.4-15.1 s, IDs 5.0-5.6 s; the two identical top-of-hour IDs shared one file.
- **Every break was cut** to the plain back-announce: Jev answered 0.94 that a faithful script stated things beyond its facts, because Jev wasn't shown the playlist (the songs the host names). Fixed: Jev now sees the playlist.
- **Still ~0.75 on faithful scripts**, so the threshold was calibrated. Same facts ("One Hundred Ways is on Quincy Jones & James Ingram's album The Dude, released in 1981."), two answers each: three faithful scripts 0.70/0.69, 0.72/0.68, 0.70/0.74; wrong year 0.97/0.97; wrong album 0.96/0.97; invented studio 0.98/0.98. Cut at **0.85**. A flipped question ("is every claim supported?") scored the faithful script 0.24 and the invented one 0.02: separated, but less clearly.
- **Recalibrated after the question changed** (facts sent as fact+source pairs; "or credit a fact to the wrong source"): faithful 0.72/0.74, 0.66/0.66, 0.74/0.67; wrong year 0.98/0.98; wrong album 0.98/0.98; wrong source ("according to Pitchfork") 0.93/0.96; invented studio 0.98/0.98. 0.85 still separates.
- **Second rehearsal** (fresh copy, the playlist fix): 9 of 10 breaks kept their cited fact, e.g. "According to Apple Music, Brotha is on Angie Stone's album Mahogany Soul…"; breaks 15-24 s.

### 23. Perplexity Sonar through the Sprites Custom API connector (Nov 27, 10:30 pm)
Spike `spikes/perplexity_check.py` (scratch), run on the Sprite. Connector `Perplexity` (custom_api `oazmIvwPutdcMvFs9wauvg`, Bearer header), added by Tarik.
- `POST /v1/sonar`, model `sonar`, `response_format` json_schema `{facts: [{text, citation}]}`: **200 in 2.6 s**. Response keys: `choices, citations, created, id, model, object, search_results, usage`; `search_context_size` "low" by default.
- Angie Stone "Brotha": 5 facts, every `citation` number mapped to `citations[n-1]` (Wikipedia, Genius, a Discogs archive copy): J Records 2001; produced by Raphael Saadiq with Jake and the Phatman; players; studios; the original has no sample (the Part II remix does).
- **Cost from `usage.cost`: $0.00519** (request $0.0025 + tokens). ~240 breaks/day for two stations ≈ $1.25/day before caching; a track's card is fetched once.
- Not tried: `/chat/completions` (the first path worked).

### 25. The Table's topic check: why Nov 27 had no episode, and the private-harm question (Nov 28, ~6:25 am)
- **Logged answers:** Nov 26 (24 threads, harm not yet asked) had 3 threads passing dispute ≥ 0.6 and low-stakes ≥ 0.6. Nov 27 (12 threads, run at 9:58 am that day) had 0: every thread's private-harm answer was 0.20-0.41, at or over the 0.20 cut, including "Hard Drive pricing has gotten bad" (0.26).
- **Pool:** threads with 6+ comments: Nov 26 30, Nov 27 26 (all day; the 9:58 am run saw 12).
- **One shared request bleeds:** 22 real Nov 27 threads plus 3 made-up threads naming a private person (with workplace and accusations) in one Jev request: the 9 real threads nearest the fakes scored 0.68-0.84 harm. Alone, the same threads scored 0.01-0.12. The Table step sent up to 25 threads in one request.
- **One thread per request, two wordings:** "Could discussing it on air harm a private individual?" → harmless 0.14-0.51 (5 of 22 under 0.20), made-up harmful 0.91-0.93. "Does it name, identify or single out a private individual (not a public figure; companies, products, projects and organizations are not private individuals) in a way that discussing it on air could harm them?" → harmless **0.01-0.12** (all 22 under 0.20), harmful **0.95-0.97**. The 0.20 cut stays.
- **Fixed:** the Table scores each thread in its own request with the second wording. On all of Nov 27, "GPT 6.2 Astra Solves a Historical Mystery" (dispute 0.68, low-stakes 0.60) passes all four checks.
- Not tested: real threads that target a private person (only made-up ones); a sample beyond one day.

### 26. Listener requests: fetching one thread from a pasted link (Nov 28, ~7:00 am)
Spikes `spikes/req_spike.py`, `req_spike2.py` (scratch), run on the Sprite; read-only database.
- **Hacker News:** search mode with `searchTags: ["story", "story_<id>"]` and `searchQuery: "*"` → the one story with its comments (HN 50670443: 1 story, 8 comments, 10 s, $0.01). An empty query or a single space returns nothing; the query is required.
- **Reddit:** the Reddit Actor with `urls: [post URL]`, `includeComments` → the post plus its comments as separate items (`dataType` post / comment): 1 + 25 (the cap set) of 267, 33 s, $0.00.
- **Apify's build/input-schema endpoint is refused by the gateway connector** (403 "endpoint is not supported"); the public API (no key) serves the input schemas.
- **Worker deployed** (`station-one-requests`), probed from outside before its secrets existed: root 404; GET /requests without or with a wrong secret 401; POST with a fake Turnstile token 303 back to the ask page with `#asked-bot`, nothing stored.

### 27. Clock sync rehearsal: breaks written to their slot, measured (Nov 28, ~7:12 am)
`spikes/clock_rehearsal.py` (scratch) on a copy of the database (`/tmp/rehearsal-clock.db`), the next 2 hours of breaks un-voiced and voiced again with the slot-length writer (Task 1); audio on the Sprite only.
- **ONE Jazz:** 6 of 6 voiced in 48 s; audio 55-70% of the slot, short by 7.8-14.0 s (median 10.9 s).
- **Rhythm Lab:** 3 of 6 voiced in 349 s (one ConnectionResetError, then the 240 s voicing budget ran out); short by 15.2-29.1 s.
- **The writer writes 47-67% of the words it is asked for** (asked ~152 for a 60.7 s slot, wrote 86; asked 66 for 26.5 s, wrote 31). Spoken pace ~2.2-2.9 words/s (mean ~2.5), as assumed.
- **Fixes:** ask for the slot's words / 0.6; refuse a script over 1.2x the slot's words (+5) in favour of the plain back-announce. In the player, time a break's audio left unfilled, a dropped unvoiced slot or a skipped item is lead that plays through (capped at 2 minutes); otherwise early lead rejoins live.
- **Rehearsal 2 (asked for the slot's words / 0.6, ~7:23-7:50 am):** the writer did not write longer: 49 words for a 39.1 s slot (asked ~163), 31 for 30 s (asked ~125), 38-40 for 25-26.5 s (asked ~104-110): about 30-36% of the ask, the same 30-50 words as before. Short by 9.2-20.0 s. **Conclusion: the writer ignores the requested length; asking for more does not fill the slot.** Voicing was also unreliable: ConnectionResetError on both stations, 2 of 5 voiced each, 754-796 s per station (budget 240 s; one call can overrun it).
- **Player (Task 2, after the fresh review):** lead from short or unvoiced breaks is repaid with pauses of at most 4 s per boundary (Tarik, 7:45 am); the listener's skips, refused songs, missing news and broken voice files play on; one automatic rejoin per 30 s at most; up to 2.5 s late plays as is.

### 28. The Table's length (Nov 28, ~10:13 am)
- **Cause:** the debaters were told "one or two spoken sentences, at most 60 words". Nov 26 and 27 points ran 21-33 words; the Nov 27 episode was 2:44 against the plan's ~6 min (opening 0:24 vs 1:30, rounds 1:29 vs 3:00).
- **Fix:** three or four spoken sentences, 60-100 words; the in-character rewrite may run to 120.
- **Rehearsal** (scratch copy of the code, `/tmp/rehearsal-table.db`, Nov 27's thread, stopped before publish): points 70-76 words, every check passed first time, episode **5:07** (question 0:28, opening 0:58, rounds 1:05/1:03/1:06, verdict 0:11, record 0:16). Not listened to. The rest of the gap to 6:00 is the code-written verdict and record lines.
