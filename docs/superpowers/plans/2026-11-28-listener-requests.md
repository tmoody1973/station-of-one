# Listener Requests ("Ask the Table") Implementation Plan

**Goal:** A listener asks The Table to argue about a topic, or sends a link to a public Hacker News or Reddit thread. Requests join the next morning's pool; Jev judges them like any thread; one that clears the usual bar airs, marked "Requested by a listener".

**Spec:** Tarik, Nov 28 6:08 am: "would be cool if the listener could request a topic for the agent to produce a podcast on or submit a link". Chosen 6:15 am: "Public form now".

## What happens, in order

1. **The form.** On The Table's show page: "What should The Table argue about?": a topic (3-120 characters) or a link to a Hacker News or Reddit thread, a Cloudflare Turnstile check (a bot test; usually invisible), Send.
2. **The receiver.** A new, separate Cloudflare Worker (`station-one-requests`; the hourly trigger stays private and untouched) at its own public address. It: verifies the Turnstile token with Cloudflare (and that it came from our site's hostname); allows 5 sends a minute per address; accepts only topic text in bounds and links on `news.ycombinator.com` or `reddit.com`; stops at 50 requests a day; stores each request in KV (Cloudflare's key-value store) for 7 days; sends the listener back to the page with "Thanks: The Table reads requests at 7 am."
3. **Collection.** The 7 am build reads the week's requests through a new Sprites gateway connector (the Worker's read address, guarded by a secret the gateway holds: the Perplexity pattern, check 23). No key on the Sprite or in the repo.
4. **Finding the thread.** At most 5 new requests a day. Reddit link: the Reddit scraper fetches that post with comments. Hacker News link: search mode with tag `story_<id>` (to prove in a spike). Topic: Hacker News search over the last 7 days, the two threads with the most comments.
5. **Judging.** Those threads join the day's pool, flagged as requested. Jev asks the same four questions, one thread per request. A requested thread that clears the usual bar (0.6 on both) is picked before feed threads. The thin-day safety net never applies to requests.
6. **On the pages.** The episode page and the show page say "Requested by a listener". The show page counts requests ("This week: 7 asked, 1 aired"); request text is never published.

## Safety rules (in code)

- Request text is only a search query. It is never shown on the site and never given to the writing model; the Table writes only from the thread's public comments, as now.
- Links outside Hacker News and Reddit are refused at the door; our code never fetches a link itself.
- Jev's private-harm and hot-topic checks are unchanged; a requested thread gets no lower bar.
- Abuse: Turnstile, a per-address rate limit, a daily cap, 7-day expiry. No IP address is stored.

## Tasks

0. Spike: the HN `story_<id>` lookup and a Reddit post URL, each returns the thread with comments (check 26).
1. Worker `requests/`: `POST /request` (Turnstile, limits, validation, KV, redirect) and `GET /requests` (secret). Validation in a pure function with node tests.
2. Form on The Table's show page (Turnstile widget; site key is public by design).
3. Station: `station/table/requests.py`: fetch, resolve to threads, flag; `pick_topic` prefers a requested thread over the full bar; record each request's outcome in SQLite; pages show "Requested by a listener" and the week's counts. Tests first.
4. Tarik's setup (below), deploy the Worker, one real request end to end on a database copy, then ask before merging.

## Tarik's part (about 15 minutes; Claude never sees the secrets)

1. Cloudflare dashboard → Turnstile → add a widget for hostname `patient-mountain-3400.fly.storage.tigris.dev`. Send Claude the **site key** (public). Keep the **secret key**.
2. In the repo: `! cd requests && npx wrangler secret put TURNSTILE_SECRET` (paste the secret key) and `! cd requests && npx wrangler secret put READ_TOKEN` (any long random string).
3. Sprites dashboard → Connectors → Custom API "ONE requests": base URL = the Worker's address (Claude sends it after deploy), header `Authorization: Bearer <READ_TOKEN>`. Send Claude the connector's ID.
