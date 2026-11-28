# Submission checklist (spec §14)

Deadline: before midnight PST, Sunday Nov 29, 2026. Demo posted by 6 pm Central Sunday.

| # | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Agent running on a Sprite | Done | Sprite `brave-indigo-lion`; builds every hour at :48, started by the Cloudflare cron (`trigger/`), visible in the control room: https://patient-mountain-3400.fly.storage.tigris.dev/control-room/index.html |
| 2 | Uses at least one Sprites connector | Done (ten) | README "Connectors" table; `docs/THURSDAY-CHECKS.md` records each proven request |
| 3 | Public repo with a README listing each connector and its job | Done | https://github.com/tmoody1973/station-of-one (README) |
| 4 | A live page the judges can open | Done | https://patient-mountain-3400.fly.storage.tigris.dev/index.html |
| 5 | Demo posted on X, Bluesky, LinkedIn or Reddit, tagging @flydotio | **Tarik** | Demo below, about 2:30 |
| 6 | Form submitted with code link, demo link and description | **Tarik** | Description below |

## Description for the form (two sentences)

Station of One is a radio station with exactly one listener, run by an agent on a Fly.io Sprite: every hour it reads public posts, lets TypeSafe AI's Jev decide what airs, publishes a synthetic-voice newscast with a control room showing every decision, and each morning grades its own past calls in public. Around the clock it also programs Rhythm Lab, a music station built from my 13 years of radio playlists, the way a real program director would: rotation, hour clocks and a weekly music meeting where Jev decides and code applies the rules, so a language model never picks the next song.

## Demo, about 2:30 (spec §14)

No length limit in the rules (Tarik, Nov 28); 2:30 is our target. Four beats and a sting. Each beat shows the agent deciding, not just the output.

| Time | Picture | Words (Tarik, on camera or voice-over) |
| --- | --- | --- |
| 0:00–0:10 | A real speaker on a desk, a clock near the hour | "I've been on the radio for 20 years. This week I built a station with exactly one listener: me." |
| 0:10–0:35 | **The news.** The clock hits the hour; the open plays ("It's ten o'clock. Here's the last hour on your internet."); front page on a phone: tap a story, tap its source, the post it came from | "Every hour an agent on a Fly.io Sprite reads the posts I'd scroll past and makes me a newscast. Every claim says where it was posted. Nothing scraped is read as fact." |
| 0:35–1:00 | **The control room:** the build's steps and tools, Jev's decisions scrolling, each with a probability; then the Corrections box with its real numbers | "A language model writes the words, but it never decides what airs. Jev decides, code applies the rules, every call is logged, and every morning the station grades its own past calls in public." |
| 1:00–1:40 | **The music stations.** Rhythm Lab's page: "On now" and the next hour; a song ends and a synthetic host break plays between songs, citing where its fact came from; then the music meeting page: adds with Jev's probability and reason; then the hour-clock drawing; a quick cut to ONE Jazz | "Around the clock it programs two music stations like a program director: my own show, 13 years of Rhythm Lab playlists, and ONE Jazz. At its first music meeting Jev added 89 records, each with a reason. Rotation and hour clocks decide the order. A language model never picks the next song." |
| 1:40–2:20 | **The Table.** The Shows page, then The Table's show page, then an episode: the question, an Uncle theory, the Anchor citing commenters, "Jev's ruling. That claim: …% likely true.", the verdict | "And every morning, two synthetic voices argue yesterday's pettiest internet fight. The Uncle has theories. The Anchor has sources. Jev referees every claim." |
| 2:20–2:30 | End card: page address, "Runs on a Fly.io Sprite", @flydotio | (station ID) "ONE, 1.0 FM. One station, one listener." |

Keep the clips real: record from the live pages, not mockups.
- The 89 is from the first meeting (Nov 27, 3:48 pm build); if a later meeting is shown, say its own number.
- The Table clip: use the first ~5-minute episode (Nov 28's, published at the 7 am build Sunday) if it is out in time; otherwise Nov 27's (2:44). Read the ruling's real number off the clip.
- Only show a station playing the top-of-hour news if it has been heard working live (not verified as of Nov 28, 10:20 am).
- Listener requests are switched off: do not show the request form unless it is switched on and tested.

## Post text

Fits X (280 with the link shortened) and Bluesky (300); LinkedIn and Reddit can take the longer story from the description.

> 20 years on the radio. For #Hacksgiving I built a station with one listener: an agent on a @flydotio Sprite makes my hourly newscast, grades its own calls, and programs my 13 years of playlists like a program director. https://patient-mountain-3400.fly.storage.tigris.dev/index.html

## Before posting

- Done Nov 27: renamed to ONE 1.0 FM (no call letters), so no FCC check is needed.
- Listen to the newest newscast once; check the control room shows a full green run.
- Open Rhythm Lab and check "On now" names a real song and the next hour has times: https://patient-mountain-3400.fly.storage.tigris.dev/radio/rhythm-lab/index.html
- Open the music meeting and skim the adds; if one is wrong for the station, say so before filming that page: https://patient-mountain-3400.fly.storage.tigris.dev/radio/rhythm-lab/meeting/index.html
- Fill in "What actually happened" in decisions 006–011 and 009, in your own words.
