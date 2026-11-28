"""Shows (decision 015): every show on the station, The Table's days, and the front page's latest episodes.
A new show is one more entry in shows() plus its own production; the pages and the front-page row follow."""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

from station.config import Prefs
from station.steps.page import (ARCHIVE_PATH, _clock, _date_label, _duration, _hour_label, audio_path, env, hour_path,
                                table_note)

SHOWS_PATH = "shows/index.html"
TABLE_SHOW_PATH = "shows/the-table/index.html"
ASK_PATH = "shows/the-table/ask/index.html"  # listener requests (decision 017)


def shows(prefs: Prefs) -> list[dict]:
    st = prefs.station
    return [
        {"id": "hourly-scroll", "name": st.show_name, "page": "/" + ARCHIVE_PATH,
         "cadence": f"Every hour, {_clock(st.first_newscast)} to {_clock(st.last_newscast)} · about five minutes",
         "about": "The news from your feeds, read so you don't have to. Jev decides what airs, and every claim is "
                  "attributed to where it was posted."},
        {"id": "the-table", "name": "The Table", "page": "/" + TABLE_SHOW_PATH,
         "cadence": f"Daily with the {_clock(st.first_newscast)} newscast · about six minutes",
         "about": "The Anchor and the Uncle argue the pettiest dispute in yesterday's threads. Jev rules on every claim "
                  "and code adds up the points, so the writer never picks the winner."},
    ]


def _day_label(day: str) -> str:
    return datetime.strptime(day, "%Y-%m-%d").strftime("%A, %B %-d")


def table_days(table_root: Path) -> list[dict]:
    """Every day The Table tried, newest first: its episode, or why there was none. Failed uploads are never listed."""
    root = Path(table_root)
    out = []
    for d in sorted((p for p in root.iterdir() if p.is_dir() and p.name[:4].isdigit()), reverse=True) if root.is_dir() else []:
        published = (d / "table.json").exists() and (d / "published").exists()
        note = None if published else table_note(d.name, root)
        if published or note:
            out.append({"day": d.name, "label": _day_label(d.name), "note": note,
                        "episode": json.loads((d / "table.json").read_text()) if published else None})
    return out


def table_card(ep: dict) -> dict:
    return {"show": "The Table", "show_page": "/" + TABLE_SHOW_PATH, "title": ep["question"], "when": _day_label(ep["day"]),
            "length": _duration(ep["audio"]["duration_ms"]), "page": f"/table/{ep['day']}/index.html",
            "play": {"src": "/" + ep["audio"]["key"], "title": ep["question"], "label": "The Table", "start": 0,
                     "chapters": ep["chapters"], "kind": "table"}}


def latest_episodes(current: dict, table_episodes: list[dict], prefs: Prefs) -> list[dict]:
    """One card per show with an episode: the newest newscast, then the newest Table episode."""
    title = f"{_hour_label(current)} newscast"
    ms = (current.get("audio") or {}).get("duration_ms")
    cards = [{"show": prefs.station.show_name, "show_page": "/" + ARCHIVE_PATH, "title": title, "when": _date_label(current),
              "length": _duration(ms) if ms else "", "page": "/" + hour_path(current["id"]),
              "play": {"src": audio_path(current), "title": title, "label": "Newscast", "start": 0,
                       "chapters": current["chapters"], "kind": "newscast"}}]
    return cards + [table_card(table_episodes[0])] if table_episodes else cards


def render_shows(cards: list[dict], prefs: Prefs) -> str:
    latest = {c["show"]: c for c in cards}
    return env().get_template("shows.html").render(shows=[{**s, "latest": latest.get(s["name"])} for s in shows(prefs)],
                                                   station=prefs.station)


def render_table_show(days: list[dict], prefs: Prefs, requests: dict | None = None) -> str:
    show = next(s for s in shows(prefs) if s["id"] == "the-table")
    eps = [d["episode"] for d in days if d["episode"]]
    return env().get_template("show.html").render(show=show, days=[{**d, "card": table_card(d["episode"]) if d["episode"] else None}
                                                                   for d in days],
                                                  record=eps[0]["record"] if eps else None, station=prefs.station, requests=requests,
                                                  ask_page="/" + ASK_PATH if prefs.requests and prefs.requests.open else None)


def render_ask(prefs: Prefs) -> str:
    return env().get_template("ask.html").render(ask=prefs.requests, station=prefs.station,
                                                 first_newscast=_clock(prefs.station.first_newscast))
