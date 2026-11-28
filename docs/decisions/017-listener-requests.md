# 017 — Listeners can ask The Table for a topic

- **Decision** — A public form lets a listener suggest a topic or a Hacker News/Reddit thread; the station treats it as a candidate that Jev judges like any other thread.
- **Why this came up** — Tarik wants a station of one to listen to its one listener, and the show list to grow (tech report, music show). The risk: a public input box on a machine-edited station invites spam, harassment and attempts to steer the writer.
- **Options**
  1. Later: write it down, mention it in the demo. No risk, no feature.
  2. Owner-only: Tarik hands the station a link by command. About an hour, no public surface.
  3. Public form with a bot check, rate limits and a separate receiving Worker; request text is only a search query; Jev's checks unchanged (chosen). About half a day plus Tarik's 15-minute setup.
- **What we chose and why** — Option 3, Tarik's call (Claude recommended option 1 before Sunday because of scope and abuse risk). The design keeps the station's rules: Jev decides, code applies thresholds, public sources only (the thread is public; the request only points at it), and nothing a listener types is published or given to the writer.
- **What we gave up** — Time from clock sync and demo prep; a new public endpoint to watch; requests are acted on once a day (7 am), not right away.
- **How we'll know if this was right** — Requests arrive and at least one airs in the first week; no spam reaches the build (the daily cap is never hit by junk); no aired request breaks the private-harm rule.
- **What actually happened** —
