# 015 — Shows: a page per show, and the latest episodes on the front page

- **Decision** — Podcasts get a Shows page, a page per show listing every episode, and a "Latest episodes" row on the front page; The Table and the hourly newscast are the first two shows.
- **Why this came up** — The Table had one episode page and a single card on the front page; there was no list of its episodes, and a second niche show (a tech report, a music show) had nowhere to go. Getting it wrong means rebuilding the front page each time a show is added.
- **Options**
  1. A Table-only episodes page. Cheapest (about an hour), but the next show needs its own page and its own front-page card.
  2. A Shows page, a show page, and a front-page row driven by one list of shows (chosen). About 2–3 hours; a new show is one entry plus its own production.
  3. A general podcast section with feeds per show, categories and search. Too big before Sunday, and two shows don't need it.
- **What we chose and why** — Option 2 (Tarik chose the direction, with marketplace.org/shows as a structure reference; Claude chose the one-list design). The structure is a common podcast-site pattern; the look is ONE's own, because the project never copies a real outlet's design.
- **What we gave up** — No per-show podcast feeds yet (the site feed still carries the newscast and Table items together); no "how long ago" times, because pages are rebuilt hourly and a relative time would go stale between builds.
- **How we'll know if this was right** — Adding a third show touches the list of shows and its own pipeline, not the front page or the Shows templates.
- **What actually happened** —
