# Demo Video Implementation Plan

**Goal:** A 3:00 demo video for the Hacksgiving judges, assembled in Remotion from live captures of the real site, real station audio, a narrator voice the site doesn't use, motion graphics, and an animated diagram of how the agents, the connectors and the Sprite work together. Plus a thumbnail.

**Spec:** Tarik, Nov 28 10:50 am: "put together the video, do the screen recordings, the voiceover using a voice that is different than any of the voices used on the site, use a sample audio of the news break and Table, incorporate motion graphics, create an animated architecture diagram explaining the agents, connectors and the Sprite, assemble using Remotion … make the video pop and stand out and create an engaging thumbnail". Beats and timings: `docs/SUBMISSION.md`, "Demo, about 3:00".

**Rules (all from CLAUDE.md, the spec and this session):**
- Every screen is a capture of the live site on the day; every number on screen is read from live data by a script, never typed by hand.
- No licensed music anywhere in the video. Songs are never heard: the music beat plays only the host's own break.
- A synthetic voice never speaks as a real person. So the narrator is **the station itself**, talking about Tarik in the third person ("he built me"). The end card says all voices are synthetic, including the narrator.
- The narrator is none of the six voices on air (Kore, Charon, Schedar, Gacrux, Algieba, Sulafat).
- Connector names appear as plain text in ONE's own Bauhaus look, not as the companies' logos. No real outlet's design.
- No API key is handled: the narrator and its word timings are made on the Sprite through the gateway (Gemini, Deepgram), the way the nightly video is.
- Nothing runs on the Sprite alongside a build. Nothing is uploaded to the public bucket without Tarik's go. The nightly vertical video (`Reel`) is not touched: the demo gets its own Remotion entry point.

## Narration (the station speaks)

| Time | Narrator | Real station audio |
| --- | --- | --- |
| 0:00–0:10 | "Tarik Moody has been on the radio for twenty years. This week he built me: a radio station with exactly one listener. Him." | the station sting |
| 0:10–0:35 | "Every hour, I read the posts he'd scroll past and make him a newscast. Every claim says where it was posted." | the newscast open ("It's ten o'clock. Here's the last hour on your internet.") and its first line, ~8 s |
| 0:35–1:20 | "Here's how an hour gets made. Apify scrapes the sources. Pinecone catches the same story told twice. Jev decides what airs, and every call comes with a probability. Ollama writes. Gemini gives me my voices. Tigris publishes, and Box archives every decision. There is no API key anywhere in me: every call goes through the Sprites connector gateway. And a language model never chooses what airs." | |
| 1:20–1:40 | "I live on one Fly.io Sprite, a real computer. A timer wakes me at forty-eight past the hour. I build, save a checkpoint, and go back to sleep. I keep my memory, which is how, every morning, I grade my own past calls in public." | |
| 1:40–2:15 | "Around the clock I program two music stations like a program director: thirteen years of Tarik's Rhythm Lab playlists, and ONE Jazz. At my first music meeting, Jev added 89 records, each with a reason. No language model ever picks the next song." | one host break, ~8 s |
| 2:15–2:50 | "And every morning, two of my voices argue yesterday's pettiest internet fight. The Uncle has theories. The Anchor has sources. Jev keeps score." | The Table: an Uncle theory, then "Jev's ruling. That claim: N% likely true.", ~15 s |
| 2:50–3:00 | "ONE, one point oh FM. One station. One listener." | the sting |

Optional: Tarik records the first line himself ("I've been on the radio for twenty years. This week I built a station with exactly one listener: me.") and the station answers. The cold open has a slot for it.

## What makes it stand out

- **The station narrates its own demo**, and says so.
- **The site's own Bauhaus look in motion:** circle, square and triangle wipes between beats, big type for the three lines that matter ("JEV DECIDES. CODE APPLIES THE RULE. A MODEL ONLY WRITES."), a chapter strip along the top so a judge always knows where they are.
- **Screens that move with purpose:** 2x captures scrolled, zoomed and ringed where the eye should go (a Jev probability, a source link, a host break's citation); the front page in a drawn phone frame.
- **Sound you can see:** audio bars that react to the real newscast and Table audio; the Table as a split screen, Anchor blue against Uncle red, with a dial swinging to Jev's ruling.
- **Word-timed captions throughout**, because most social video plays muted.
- **Frame 0 is the poster**, so sites that pick the first frame show the thumbnail.

## The architecture diagram (inside 0:35–1:20, ~25 s)

Drawn and animated in Remotion (SVG), in sync with the narration:
1. A clock hand reaches :48; a Cloudflare timer pulses; the Sprite box wakes (lights up).
2. Inside the Sprite, the build's steps appear left to right: scrape, find duplicates, judge, rundown, write, voice, assemble, publish, archive.
3. A stream of dots (posts) enters; at "judge" most fall away and a few go on, each tagged with a probability (the real counts for that hour: posts read, posts aired).
4. Every outside call leaves the Sprite through one gate, the connector gateway, to its named connector as the narrator says it: Apify, Pinecone, TypeSafe AI (Jev), Ollama Cloud, Gemini, Tigris, Box. A stamp: "0 API keys in the Sprite, the code or the repo".
5. Finished pages and audio drop into the bucket; the Sprite dims (asleep); one listener presses play, served from the bucket.
6. A second, slower loop appears beside it: the two music stations scheduled two hours ahead, every hour.

## Tasks

1. **Set up.** Branch `demo-video`. A separate Remotion entry (`video/src/demo/`) with compositions `Demo` (1920×1080, 30 fps) and `Thumb` (1280×720 still). `npm ci` in `video/` on the Mac. Look up Remotion 4.0.547 docs (Context7) and the `remotion-best-practices` skill before writing code. Check: `npx remotion render Reel` still works, untouched.
2. **Voice.** Three audition clips of line 1 in three voices the site doesn't use; Tarik picks by ear. Then one file per narration line, made on the Sprite through the Gemini connector (`spikes/demo_vo.py`, scratch), with Deepgram word timings; pulled with `sprite file pull`.
3. **Station audio.** From the public MP3s: the newscast open, one host break, one Table exchange with its ruling, chosen from the scripts and chapter timings, cut with ffmpeg and matched in loudness.
4. **Captures** (`spikes/demo_capture.mjs`, ego-browser): 2x full-page captures of the front page, a story page and its source, control room, Corrections box, Rhythm Lab, the music meeting, the hour clock, ONE Jazz, Shows, a Table episode, About; phone-size captures of the front page; two or three short real recordings where motion matters (the player bar playing; The Table's chapters); the Box archive folder (checked by eye for anything private first); the real output of `sprite checkpoint list` as text. One `props.json` of real numbers read from the live data.
5. **Shared kit:** theme from `_bauhaus.css`; `ScreenFrame` (scroll, zoom, ring), `PhoneFrame`, connector chip, shape wipes, chapter strip; reuse `Captions`, `AudioBars`, `ScoreDial` from the nightly video.
6. **Scenes:** cold open, news, control room, architecture diagram, the Sprite (typed terminal from the real output, Corrections), music stations, The Table, end card. Each scene's length comes from its audio, measured, never guessed.
7. **Sound.** Narration, station audio, sting; the bed (if any) ducked under speech and out under station audio; final loudness pass with ffmpeg.
8. **Rough cut** at half size → Tarik reviews → fixes.
9. **Sunday refresh.** After the 7 am build: re-capture (fresh numbers; the first ~5-minute Table episode), final render.
10. **Thumbnail.** Three variants as Remotion stills; Tarik picks; the pick is also frame 0.
11. **Checks before hand-off:** every number matches the live page; no song audible; nothing secret on screen; captions match the words; the synthetic-voice line is on the end card; length ≤ 3:00 (and a 2:20 cut if it goes on X without Premium); it reads with the sound off.
12. **Hand-off:** the MP4, the captions file, the thumbnail PNG, updated post text in `docs/SUBMISSION.md`. Tarik posts it.

## Timeline (Central)

| When | What |
| --- | --- |
| Sat, by noon | Decisions, voice audition, narration locked |
| Sat, noon–2 pm | Captures, station audio, numbers |
| Sat, 2–6 pm | Kit, scenes, diagram |
| Sat, ~6 pm | Rough cut to Tarik |
| Sat evening | Fixes; thumbnail variants |
| Sun, 7:15–10 am | Refresh after the 7 am build; final render; checks |
| Sun, by 6 pm | Tarik posts (spec deadline for the demo) |

## Risks

- **Voicing drops connections** (seen today in rehearsals): one line per request, retried; the audition proves the path first.
- **Time.** If Saturday runs long, cut in this order: real recordings (captures only), the second music-station loop in the diagram, thumbnail variants (one instead of three). The diagram and captions stay.
- **A capture shows a publisher's photo or album art.** They are part of the product's pages; shots are framed on the station's own words and numbers, and no song is heard.
- **X without Premium takes 2:20 at most** (LinkedIn 15 min, Bluesky 10 min, Reddit 15 min; checked Nov 28).
