"""Shows (plan 2026-11-28-shows): the list of shows, the Table's days, and the front page's latest episodes."""
import json
import re

from station.config import load_prefs
from station.steps.shows import latest_episodes, shows, table_days
from tests.test_story_page import _newscast


def _ep(day: str, question: str = "Is tabs better than spaces?") -> dict:
    return {"day": day, "question": question, "verdict": {"winner": "uncle", "anchor": 2.9, "uncle": 2.97},
            "record": {"anchor": 0, "uncle": 1, "draw": 0},
            "chapters": [{"title": "The question", "start_ms": 0, "end_ms": 21000}],
            "audio": {"duration_ms": 361000, "bytes": 1, "key": f"audio/table-{day}-abc.mp3"}}


def _day(root, day: str, ep: dict | None = None, none: bool = False, published: bool = True) -> None:
    d = root / day
    d.mkdir(parents=True)
    if ep:
        (d / "table.json").write_text(json.dumps(ep))
        if published:
            (d / "published").write_text("")
    if none:
        (d / "topic.json").write_text(json.dumps({"none": True, "reason": "no thread was both a real dispute and low-stakes"}))


def test_table_days_newest_first_with_the_days_without_an_episode(tmp_path):
    _day(tmp_path, "2026-11-26", _ep("2026-11-26"))
    _day(tmp_path, "2026-11-27", none=True)
    _day(tmp_path, "2026-11-25", _ep("2026-11-25"), published=False)  # failed to upload: never listed
    days = table_days(tmp_path)
    assert [d["day"] for d in days] == ["2026-11-27", "2026-11-26"]
    assert days[0]["episode"] is None and "real dispute and low-stakes" in days[0]["note"]
    assert days[0]["label"] == "Friday, November 27"
    assert days[1]["episode"]["question"] == "Is tabs better than spaces?" and days[1]["note"] is None


def test_latest_episodes_one_card_per_show():
    prefs = load_prefs()
    cards = latest_episodes(_newscast(), [_ep("2026-11-26")], prefs)
    assert [c["show"] for c in cards] == ["The Hourly Scroll", "The Table"]
    news, table = cards
    assert news["title"] == "10:00 am newscast" and news["when"] == "Friday, November 27" and news["length"] == "1:00"
    assert news["play"]["src"] == "/audio/2026-11-27T10-abcd1234.mp3" and news["page"] == "/h/2026-11-27/1000/index.html"
    assert table["title"] == "Is tabs better than spaces?" and table["when"] == "Thursday, November 26" and table["length"] == "6:01"
    assert table["play"] == {"src": "/audio/table-2026-11-26-abc.mp3", "title": "Is tabs better than spaces?", "label": "The Table",
                             "start": 0, "chapters": _ep("2026-11-26")["chapters"], "kind": "table"}
    assert table["page"] == "/table/2026-11-26/index.html" and table["show_page"] == "/shows/the-table/index.html"


def test_a_show_without_episodes_has_no_card():
    assert [c["show"] for c in latest_episodes(_newscast(), [], load_prefs())] == ["The Hourly Scroll"]


def test_every_show_has_a_page_and_a_description():
    for s in shows(load_prefs()):
        assert s["page"].startswith("/") and s["page"].endswith("index.html") and s["about"] and s["cadence"]


def _pages(tmp_path):
    from station.steps.shows import render_shows, render_table_show
    prefs = load_prefs()
    _day(tmp_path, "2026-11-26", _ep("2026-11-26"))
    _day(tmp_path, "2026-11-27", none=True)
    eps = [d["episode"] for d in table_days(tmp_path) if d["episode"]]
    return render_shows(latest_episodes(_newscast(), eps, prefs), prefs), render_table_show(table_days(tmp_path), prefs)


def test_shows_page_lists_every_show_with_its_latest_episode(tmp_path):
    html, _ = _pages(tmp_path)
    assert "The Hourly Scroll" in html and "The Table" in html
    assert 'href="/shows/the-table/index.html"' in html and 'href="/archive/index.html"' in html
    assert html.count("data-play=") == 2 and "/audio/table-2026-11-26-abc.mp3" in html
    assert html.count('id="wone-player"') == 1


def test_table_show_page_lists_every_day(tmp_path):
    _, html = _pages(tmp_path)
    assert html.index("Friday, November 27") < html.index("Thursday, November 26")  # newest first
    assert "No episode" in html and "real dispute and low-stakes" in html
    assert 'href="/table/2026-11-26/index.html"' in html and html.count("data-play=") == 1
    assert "Anchor 0, Uncle 1" in html  # the season record


def test_front_page_has_latest_episodes():
    from station.steps.page import render_front
    n = _newscast()
    html = render_front(n, [n], load_prefs(), table=_ep("2026-11-26"),
                        table_note="Jev found no thread that was both a real dispute and low-stakes")
    assert "Latest episodes" in html and 'href="/shows/index.html"' in html
    assert "/audio/table-2026-11-26-abc.mp3" in html and 'href="/shows/the-table/index.html"' in html
    assert "The Hourly Scroll · Friday, November 27" in html and "The Table · Thursday, November 26" in html
    assert "No episode today: Jev found no thread" in html


def test_table_episode_page_links_to_its_show():
    from station.table.build import render_table
    from tests.test_shell_templates import _with_content
    assert 'href="/shows/the-table/index.html"' in _with_content()["table"]


ASK = {"post_url": "https://station-one-requests.example.workers.dev/request", "site_key": "0x4AAAAAAA-public-site-key",
       "connection": "conn123"}


def test_requests_block_is_optional():
    from dataclasses import replace
    prefs = load_prefs()
    assert replace(prefs, requests=None).requests is None  # the field exists
    from station.config import Requests
    assert Requests().post_url is None


def test_ask_page_has_the_form_and_the_bot_check():
    from dataclasses import replace
    from station.config import Requests
    from station.steps.shows import render_ask
    html = render_ask(replace(load_prefs(), requests=Requests(**ASK)))
    assert f'action="{ASK["post_url"]}"' in html and 'method="post"' in html
    assert f'data-sitekey="{ASK["site_key"]}"' in html and 'name="topic"' in html and 'name="link"' in html
    assert re.findall(r"<script[^>]*>", html) == ['<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer>',
                                                 '<script src="/shell.js" defer>']
    assert "data-full-load" in html  # the shell loads it whole, so the bot check's script runs
    for outcome in ("ok", "bot", "slow", "full", "bad"):
        assert f'id="asked-{outcome}"' in html


def test_ask_link_only_when_requests_are_set_up(tmp_path):
    from dataclasses import replace
    from station.config import Requests
    from station.steps.shows import render_table_show
    assert "/shows/the-table/ask/" not in render_table_show([], load_prefs())
    assert 'href="/shows/the-table/ask/index.html"' in render_table_show([], replace(load_prefs(), requests=Requests(**ASK)))
