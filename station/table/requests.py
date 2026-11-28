"""Listener requests, step 1b of The Table (decision 017): the week's new requests become public threads for Jev to judge.
A listener's words are only ever a search query: never kept in our log, never published, never shown to the writer."""
from __future__ import annotations

import json
import re
from datetime import datetime
from pathlib import Path

from station.steps.scrape import ACTORS, _hn, _reddit, run_actor
from station.store import upsert_posts
from station.table.threads import Thread

MAX_NEW_PER_DAY = 5
TOPIC_THREADS = 2  # a topic is searched on Hacker News; the two most relevant threads with enough comments
MIN_COMMENTS = 6  # the same bar as the day's feed threads (threads.py)
BEAT = "table-request"
WEEK_S = 7 * 86400
HN_LINK = re.compile(r"^https://news\.ycombinator\.com/item\?id=(\d{1,10})$")
REDDIT_LINK = re.compile(r"^https://www\.reddit\.com/r/\w{2,21}/comments/[a-z0-9]{4,10}/$")


def fetch(gw, connection: str) -> list[dict]:
    """The requests Worker's GET /requests, through the gateway connector that holds its secret."""
    return gw.json("GET", connection, "/requests").get("requests") or []


def _load(log: Path) -> dict:
    try:
        return json.loads(Path(log).read_text())
    except (OSError, ValueError):
        return {}


def new_requests(reqs: list[dict], log: Path, limit: int = MAX_NEW_PER_DAY) -> list[dict]:
    done = _load(log)
    return sorted((r for r in reqs if r.get("id") and r["id"] not in done), key=lambda r: r.get("at") or "")[:limit]


def _valid(r: dict) -> bool:  # the Worker checked at the door; data from outside is checked again here
    link, topic = r.get("link") or "", r.get("topic") or ""
    if link:
        return bool(HN_LINK.match(link) or REDDIT_LINK.match(link))
    return isinstance(topic, str) and 3 <= len(topic) <= 120


def scrape_for(r: dict, now: datetime) -> tuple[str, dict]:
    """Which Actor and input find the request's thread (check 26)."""
    link = r.get("link") or ""
    m = HN_LINK.match(link)
    if m:  # one story by its tag; the query is required, "*" matches it
        return "hackernews", {"mode": "search", "searchQuery": "*", "searchTags": ["story", f"story_{m.group(1)}"], "maxItems": 1,
                              "includeComments": True, "maxCommentDepth": 1}
    if link:
        return "subreddit", {"urls": [link], "includeComments": True, "maxCommentsPerPost": 25, "commentDepth": 1, "includeNsfw": False}
    return "hackernews", {"mode": "search", "searchQuery": r["topic"], "searchTags": ["story"], "sortSearchBy": "relevance",
                          "dateFromUnix": int(now.timestamp()) - WEEK_S, "minComments": MIN_COMMENTS, "maxItems": TOPIC_THREADS,
                          "includeComments": True, "maxCommentDepth": 1}


def to_threads(source_type: str, items: list[dict]) -> list[Thread]:
    if source_type == "hackernews":
        return [Thread(story, tuple(comments)) for story, *comments in (_hn(it, BEAT) for it in items)]
    # the Reddit Actor marks items with dataType (check 26); _reddit reads "type"
    posts = [p for it in items for p in _reddit({**it, "type": it.get("dataType") or it.get("type")}, BEAT)]
    stories = [p for p in posts if p.kind == "story"]
    return [Thread(stories[0], tuple(p for p in posts if p.kind == "comment"))] if stories else []


def requested_threads(gw, db, reqs: list[dict], log: Path, now: datetime, run=run_actor) -> list[Thread]:
    """Each new request's public thread(s), saved as ordinary posts; every request's outcome logged (never its words)."""
    done, found = _load(log), []
    for r in reqs:
        entry = {"kind": r.get("kind"), "asked_at": r.get("at"), "handled_at": now.isoformat()}
        if not _valid(r):
            done[r["id"]] = {**entry, "outcome": "refused"}
            continue
        try:
            source, inp = scrape_for(r, now)
            items = run(gw, ACTORS[source], inp, cap_usd=0.10, memory_mb=1024 if source == "hackernews" else None, timeout_s=120).items
            got = [t for t in to_threads(source, items) if len(t.comments) >= MIN_COMMENTS]
        except Exception as e:  # noqa: BLE001 — one request's lookup must never stop the Table
            done[r["id"]] = {**entry, "outcome": "lookup failed", "error": type(e).__name__}
            continue
        if not got:
            done[r["id"]] = {**entry, "outcome": "no thread with enough discussion"}
            continue
        upsert_posts(db, [p for t in got for p in (t.story, *t.comments)])
        done[r["id"]] = {**entry, "outcome": "candidate", "story_ids": [t.story.id for t in got]}
        found += got
    Path(log).write_text(json.dumps(done, indent=1))
    return found


def mark_outcomes(log: Path, picked: str | None) -> None:
    """After the pick: each candidate request either aired or was judged and not picked."""
    done = _load(log)
    updated = {rid: ({**e, "outcome": "aired" if picked in e.get("story_ids", []) else "not picked"} if e.get("outcome") == "candidate" else e)
               for rid, e in done.items()}
    Path(log).write_text(json.dumps(updated, indent=1))


def week_counts(log: Path, now: datetime) -> dict | None:
    """Requests handled in the last 7 days: how many asked, how many aired. None when there were none."""
    since = now.timestamp() - WEEK_S
    week = [e for e in _load(log).values() if e.get("handled_at") and datetime.fromisoformat(e["handled_at"]).timestamp() >= since]
    return {"asked": len(week), "aired": sum(e.get("outcome") == "aired" for e in week)} if week else None
