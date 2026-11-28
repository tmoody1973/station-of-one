# Submission checklist (spec §14)

Deadline: before midnight PST, Sunday Nov 29, 2026. Demo posted by 6 pm Central Sunday.

| # | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Agent running on a Sprite | Done | Sprite `brave-indigo-lion`; builds every hour at :48, started by the Cloudflare cron (`trigger/`), visible in the control room: https://patient-mountain-3400.fly.storage.tigris.dev/control-room/index.html |
| 2 | Uses at least one Sprites connector | Done (ten) | README "Connectors" table; `docs/THURSDAY-CHECKS.md` records each proven request |
| 3 | Public repo with a README listing each connector and its job | Done | https://github.com/tmoody1973/station-of-one (README) |
| 4 | A live page the judges can open | Done | https://patient-mountain-3400.fly.storage.tigris.dev/index.html |
| 5 | Demo posted on X, Bluesky, LinkedIn or Reddit, tagging @flydotio | **Tarik** | Demo below, about 3:00 |
| 6 | Form submitted with code link, demo link and description | **Tarik** | Description below |

## Description for the form (two sentences)

Station of One is a radio station with exactly one listener, run by an agent on a Fly.io Sprite: every hour it reads public posts, lets TypeSafe AI's Jev decide what airs, publishes a synthetic-voice newscast with a control room showing every decision, and each morning grades its own past calls in public. Around the clock it also programs Rhythm Lab, a music station built from my 13 years of radio playlists, the way a real program director would: rotation, hour clocks and a weekly music meeting where Jev decides and code applies the rules, so a language model never picks the next song.

## Demo, about 3:00 (spec §14)

No length limit in the rules (Tarik, Nov 28); 3:00 is our target (2:30 plus 30 s to show the Sprite and the connectors; Tarik, Nov 28). The judges come from TypeSafe AI, Box, Fly.io, Pinecone, Ollama and Apify (spec: each must do "visible, necessary work"), so every one is named while its work is on screen. This is a script to record from the live pages; nothing in the repo renders it.

| Time | Picture | Words (Tarik, on camera or voice-over) | Shows |
| --- | --- | --- | --- |
| 0:00–0:10 | A real speaker on a desk, a clock near the hour | "I've been on the radio for 20 years. This week I built a station with exactly one listener: me." | |
| 0:10–0:35 | **The news.** The clock hits the hour; the open plays ("It's ten o'clock. Here's the last hour on your internet."); front page on a phone: tap a story, tap its source | "Every hour an agent reads the posts I'd scroll past and makes me a newscast. Every claim says where it was posted." | Gemini voices |
| 0:35–1:20 | **The control room:** the hour's build, step by step, each step naming its tool (hold on each step as it is named); Jev's decisions scrolling with probabilities; a quick cut to the "Station of One archive" folder in Box | "Here's that hour's build. Apify scrapes the sources. Pinecone catches the same story twice. Jev decides what airs, and every call has a probability. Ollama writes, Gemini voices, Tigris publishes, Box archives the whole decision log. And there's no API key anywhere: every call goes through the Sprites connector gateway." | Apify, Pinecone, Jev, Ollama, Gemini, Tigris, Box, the gateway |
| 1:20–1:40 | **The Sprite.** A terminal: `sprite checkpoint list -s brave-indigo-lion`, a checkpoint per build ("build 2026-11-28T10"); then the Corrections box with its real numbers | "It all runs on one Fly.io Sprite, a real computer. A timer wakes it at 48 past every hour; it builds, saves itself, and goes back to sleep, and it keeps its memory: a database of every call, saved after every build. That memory is how, every morning, it grades its own past calls in public." | Fly.io Sprite, Pinecone (Corrections) |
| 1:40–2:15 | **The music stations.** Rhythm Lab's page: "On now"; a host break plays between songs, citing where its fact came from; the music meeting page: adds with Jev's probability and reason; the hour-clock drawing; a quick cut to ONE Jazz | "Around the clock it programs two music stations like a program director: 13 years of my Rhythm Lab playlists, and ONE Jazz. At its first music meeting Jev added 89 records, each with a reason. A language model never picks the next song." | Jev, Ollama (breaks), Gemini, Apple Music |
| 2:15–2:50 | **The Table.** The Shows page, then let the episode play about 15 s with no voice-over: an Uncle theory, the Anchor citing commenters, "Jev's ruling. That claim: …% likely true.", the verdict | "And every morning, two synthetic voices argue yesterday's pettiest internet fight. The Uncle has theories. The Anchor has sources. Jev referees every claim, and keeps the season record." | Jev, Ollama, Gemini |
| 2:50–3:00 | End card: page address, "Runs on a Fly.io Sprite", @flydotio | (station ID) "ONE, 1.0 FM. One station, one listener." | Fly.io |

Keep the clips real: record from the live pages, not mockups.
- The 89 is from the first meeting (Nov 27, 3:48 pm build); if a later meeting is shown, say its own number.
- The Table clip: use the first ~5-minute episode (Nov 28's, published at the 7 am build Sunday) if it is out in time; otherwise Nov 27's (2:44). Read the ruling's real number off the clip.
- Only show a station playing the top-of-hour news if it has been heard working live (not verified as of Nov 28, 10:20 am).
- The terminal and Box shots: check nothing secret is on screen (tokens, emails, other folders) before recording.
- Listener requests are switched off: do not show the request form unless it is switched on and tested.

## The finished video (Nov 28)

`video/out/station-of-one-demo.mp4` (1080p, 2:56, the station narrates in the Gemini voice Puck, which no show on the site uses) and
`video/out/station-of-one-thumbnail.png`. Built by `docs/superpowers/plans/2026-11-28-demo-video.md`: `spikes/demo_capture.mjs` (live captures),
`spikes/demo_vo.py` (narration, on the Sprite), `spikes/demo_assets.py` (clips and every on-screen number, read from the pages), then
`cd video && npx remotion render src/demo/index.ts Demo out/station-of-one-demo.mp4 --props=public/demo/props.json`.
The background music was generated with ElevenLabs on Tarik's Mac, outside the Sprite; it is not a Sprites connector.

## Post text (X, long post; Tarik has Premium)

Handles read from each company's own site on Nov 28. Gemini and Apple Music are left as plain text (no product handle confirmed).
`#Hacksgiving` is not named on the event page. Update "This morning it said 0 of 5" from the front page's Corrections box on the day of posting.

> I've been on the radio for 20 years. This week I built a station with exactly one listener: me.
>
> It's called ONE, 1.0 FM, and an agent runs it on a @flydotio Sprite. In the video the station explains itself, in a synthetic voice, which felt right.
>
> Every hour it reads the public posts I'd normally scroll past (about 1,300 a day) and makes me a newscast. The part I care about most is who decides. A language model writes the words, but it doesn't get to pick what airs. Jev, from @typesafeai, answers plain questions about each post with a probability. Will this still matter in a week? Could airing it hurt a private person? Then ordinary code applies the rule. You can read every one of those calls in the control room.
>
> It also keeps score on itself. Each morning the front page shows how last week's picks held up. This morning it said 0 of 5. I left it up.
>
> Then there's the music. I gave it 13 years of my Rhythm Lab playlists, and it programs them around the clock the way a program director would, with a music meeting and hour clocks. There's a jazz station too. The hosts between songs are synthetic. One of the station IDs says "Listener-supported. Listener, singular."
>
> And every morning two synthetic voices argue about the pettiest thing on the internet from the day before. One of them is called the Uncle. He has theories. Jev referees.
>
> Eleven connectors do the work, and no API key lives in the Sprite or the repo. @apify scrapes the sources. @pinecone catches the same story told twice. @ollama writes. Google Gemini voices it. @TigrisData hosts the pages and @Box archives every decision. @DeepgramAI times the captions, @perplexity_ai finds the facts the music hosts cite, and @AnthropicAI's Claude picks the repair when a step fails. Apple Music's catalog matches the songs.
>
> If you open it and it says "A quiet hour," that's the station telling you nothing new cleared the bar.
>
> #Hacksgiving
> https://patient-mountain-3400.fly.storage.tigris.dev/index.html

## Form answers

**What does your agent do?** It runs a radio station with exactly one listener: me. Every hour, on a Fly.io Sprite, it reads the public posts I'd otherwise scroll past, lets TypeSafe AI's Jev decide what makes air, and publishes a newscast in synthetic voices. Around the clock it also programs two music stations, and every morning it grades its own past calls in public.

**Which Sprites connector (or connectors) did you use?** Apify, TypeSafe AI (Jev), Ollama Cloud, Google Gemini, Pinecone, Box, Tigris, Deepgram and Anthropic, plus two Custom API connectors (Apple Music and Perplexity). No API key lives in the Sprite or the repo.

**Is there anything else you'd like the judges to know?** (Update "0 of 5" from the front page's Corrections box on the day you submit.)

> I've spent 20 years in radio, so I built this the way a station runs: an editor, a newsroom, a program director, a weekly music meeting. The rule I held to is that a language model never chooses what airs. Jev answers typed questions with a probability, plain code applies fixed thresholds, and the model only writes. You can check every call yourself in the control room.
>
> If you open the site and it says "A quiet hour," that's on purpose. Nothing new cleared the bar that hour, and the station says so. It also grades its own calls from a week earlier on the front page. As I write this it reads 0 of 5, and I left it up.
>
> The music stations play through the listener's own Apple Music, so the station never stores or streams a song. Rhythm Lab is programmed from 13 years of my own show's playlists. Every voice is synthetic, and the pages say so.
>
> There's a page written for you: https://patient-mountain-3400.fly.storage.tigris.dev/about/index.html
>
> Also, The Table has a host called the Uncle. He would like to be considered for the Weird Uncle Award.

## Before posting

- Done Nov 27: renamed to ONE 1.0 FM (no call letters), so no FCC check is needed.
- Listen to the newest newscast once; check the control room shows a full green run.
- Open Rhythm Lab and check "On now" names a real song and the next hour has times: https://patient-mountain-3400.fly.storage.tigris.dev/radio/rhythm-lab/index.html
- Open the music meeting and skim the adds; if one is wrong for the station, say so before filming that page: https://patient-mountain-3400.fly.storage.tigris.dev/radio/rhythm-lab/meeting/index.html
- Fill in "What actually happened" in decisions 006–011 and 009, in your own words.
