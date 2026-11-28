"""Listener requests on the station side (decision 017): new requests, the scrape each needs, threads, outcomes."""
import json
from datetime import UTC, datetime

from station.steps.scrape import ActorRun
from station.table import requests as rq
from station.table.topic import pick_topic

NOW = datetime(2026, 11, 29, 13, 0, tzinfo=UTC)


def req(i, **kw):
    return {"id": f"req:2026-11-28T1{i}:00:00Z:ab{i}", "kind": "topic", "topic": f"topic {i}", "link": None,
            "at": f"2026-11-28T1{i}:00:00Z", **kw}


def hn_item(sid, n):
    return {"id": sid, "title": f"Story {sid}", "url": "https://x", "score": 10, "descendants": n, "createdAt": "2026-11-27T14:00:00Z",
            "by": "a", "comments": [{"id": f"{sid}{k}", "text": f"<p>c{k}</p>", "by": "b", "createdAt": "2026-11-27T15:00:00Z"} for k in range(n)]}


def test_new_requests_skip_handled_ones_and_stop_at_five(tmp_path):
    log = tmp_path / "requests.json"
    log.write_text(json.dumps({req(0)["id"]: {"outcome": "aired"}}))
    new = rq.new_requests([req(i) for i in range(7)][::-1], log)
    assert [r["id"] for r in new] == [req(i)["id"] for i in range(1, 6)]  # oldest first, the handled one skipped


def test_what_each_request_asks_the_scraper_for():
    hn = rq.scrape_for({"kind": "link", "link": "https://news.ycombinator.com/item?id=50670443", "topic": None}, NOW)
    assert hn[0] == "hackernews" and hn[1]["searchQuery"] == "*" and hn[1]["searchTags"] == ["story", "story_50670443"]
    reddit = rq.scrape_for({"kind": "link", "link": "https://www.reddit.com/r/programming/comments/1abcde/", "topic": None}, NOW)
    assert reddit[0] == "subreddit" and reddit[1]["urls"] == ["https://www.reddit.com/r/programming/comments/1abcde/"]
    topic = rq.scrape_for({"kind": "topic", "topic": "tabs vs spaces", "link": None}, NOW)
    assert topic[0] == "hackernews" and topic[1]["mode"] == "search" and topic[1]["searchQuery"] == "tabs vs spaces"
    assert topic[1]["dateFromUnix"] == int(NOW.timestamp()) - 7 * 86400 and topic[1]["maxItems"] == rq.TOPIC_THREADS


def test_reddit_items_become_one_thread():
    items = [{"dataType": "post", "id": "p1", "title": "Tabs?", "subreddit": "programming", "permalink": "/r/programming/comments/p1/x/"},
             *[{"dataType": "comment", "id": f"c{k}", "body": f"c{k}", "postTitle": "Tabs?", "permalink": "/r/programming/comments/p1/x/c"}
               for k in range(7)]]
    (t,) = rq.to_threads("subreddit", items)
    assert t.story.id == "reddit:p1" and t.story.kind == "story" and len(t.comments) == 7 and {c.kind for c in t.comments} == {"comment"}


def test_requests_become_saved_threads_and_every_outcome_is_logged(tmp_path, make_db):
    db = make_db()
    log = tmp_path / "requests.json"
    runs = {"story_1": [hn_item(1, 8)], "story_2": [hn_item(2, 2)]}  # request 2's thread has too little discussion

    def run(gw, actor, inp, **kw):
        if inp.get("searchQuery") == "boom":
            raise RuntimeError("actor failed")
        return ActorRun(runs.get(inp.get("searchTags", ["", ""])[1], []), "r", "SUCCEEDED", 0.01)

    reqs = [req(1, kind="link", topic=None, link="https://news.ycombinator.com/item?id=1"),
            req(2, kind="link", topic=None, link="https://news.ycombinator.com/item?id=2"),
            req(3, topic="boom")]
    threads = rq.requested_threads(None, db, reqs, log, NOW, run=run)
    assert [t.story.id for t in threads] == ["hn:1"]
    assert db.execute("SELECT COUNT(*) FROM posts WHERE id LIKE 'hn:1%'").fetchone()[0] == 9  # saved like any post
    out = json.loads(log.read_text())
    assert out[reqs[0]["id"]]["outcome"] == "candidate" and out[reqs[0]["id"]]["story_ids"] == ["hn:1"]
    assert out[reqs[1]["id"]]["outcome"] == "no thread with enough discussion"
    assert out[reqs[2]["id"]]["outcome"] == "lookup failed"
    assert "topic" not in out[reqs[2]["id"]]  # the listener's words are not kept in the log either


def test_a_requested_thread_over_the_usual_bar_wins():
    feed = {"story_id": "hn:9", "dispute": 0.95, "low_stakes": 0.95, "hot_topic": 0.0, "private_harm": 0.0}
    asked = {"story_id": "hn:1", "dispute": 0.65, "low_stakes": 0.7, "hot_topic": 0.0, "private_harm": 0.0, "requested": True}
    assert pick_topic([feed, asked])["story_id"] == "hn:1"


def test_a_requested_thread_gets_no_lower_bar():
    feed = {"story_id": "hn:9", "dispute": 0.55, "low_stakes": 0.9, "hot_topic": 0.0, "private_harm": 0.0}
    asked = {"story_id": "hn:1", "dispute": 0.58, "low_stakes": 0.99, "hot_topic": 0.0, "private_harm": 0.0, "requested": True}
    assert pick_topic([feed, asked])["story_id"] == "hn:9"  # a thin day: the net is for feed threads only
    assert pick_topic([{**asked, "private_harm": 0.3, "dispute": 0.9}]) is None


def test_the_topic_step_judges_requests_first_and_logs_the_outcome(tmp_path, monkeypatch):
    from dataclasses import replace

    from station.__main__ import main
    from station.config import Requests, load_prefs
    from station.store import open_db
    from station.table import topic as topic_mod

    monkeypatch.setenv("STATION_DB", str(tmp_path / "s.db"))
    open_db(tmp_path / "s.db").close()
    monkeypatch.setattr("station.__main__.load_prefs", lambda: replace(load_prefs(), requests=Requests(connection="conn-req")))
    monkeypatch.setattr("station.__main__.Gateway", lambda: None)
    monkeypatch.setattr(rq, "fetch", lambda gw, conn: [req(1, kind="link", topic=None, link="https://news.ycombinator.com/item?id=1")])
    monkeypatch.setattr(rq, "run_actor", lambda gw, actor, inp, **kw: ActorRun([hn_item(1, 8)], "r", "SUCCEEDED", 0.01))
    seen = []
    monkeypatch.setattr(topic_mod, "score_threads", lambda gw, ts: (seen.extend(t.story.id for t in ts) or
                        [{"story_id": "hn:1", "dispute": 0.7, "low_stakes": 0.8, "hot_topic": 0.0, "private_harm": 0.01}], "jev-1.14.0"))
    run = tmp_path / "table" / "2026-11-28"
    assert main(["table-topic", "--run", str(run)]) == 0
    assert seen[0] == "hn:1"  # requests are scored first, inside the 25-thread limit
    topic = json.loads((run / "topic.json").read_text())
    assert topic["story"]["id"] == "hn:1" and topic["scores"]["requested"] is True
    log = json.loads((tmp_path / "table" / "requests.json").read_text())
    assert list(log.values())[0]["outcome"] == "aired"


def test_requested_episode_says_so_and_the_show_page_counts_the_week(tmp_path):
    from station.config import load_prefs
    from station.steps.shows import render_table_show
    from station.table.build import render_table
    from tests.table.test_table_build import EPISODE
    assert "Requested by a listener" in render_table({**EPISODE, "requested": True}, load_prefs())
    assert "Requested by a listener" not in render_table(EPISODE, load_prefs())
    html = render_table_show([], load_prefs(), requests={"asked": 7, "aired": 1})
    assert "Listener requests, last 7 days: 7 asked, 1 aired" in html


def test_week_counts(tmp_path):
    log = tmp_path / "requests.json"
    log.write_text(json.dumps({"a": {"handled_at": "2026-11-28T13:00:00+00:00", "outcome": "aired"},
                               "b": {"handled_at": "2026-11-28T13:00:00+00:00", "outcome": "not picked"},
                               "old": {"handled_at": "2026-11-01T13:00:00+00:00", "outcome": "aired"}}))
    assert rq.week_counts(log, NOW) == {"asked": 2, "aired": 1}
    assert rq.week_counts(tmp_path / "none.json", NOW) is None
