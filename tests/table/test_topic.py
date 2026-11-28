from station.table.threads import Thread
from station.table.topic import pick_topic, score_threads
from tests.fakes import FakeGateway, ok
from tests.table.test_threads import p


def thread(i, n=7):
    return Thread(p(f"hn:{i}", "story", f"Story {i}"), tuple(p(f"hn:{i}{k}", "comment", f"Comment on: Story {i}") for k in range(n)))


def jev(per_thread):  # one Jev reply per thread, in order: each thread is scored in its own request
    replies = [ok({"model": "jev-1.14.0", "answers": {
        "dispute_0": {"type": "noul", "noul": d}, "low_stakes_0": {"type": "noul", "noul": lo},
        "hot_topic_0": {"type": "noul", "noul": hot}, "private_harm_0": {"type": "noul", "noul": 0.0}}}) for d, lo, hot in per_thread]
    return FakeGateway({("POST", "typesafe", "/v1/systemone"): replies})


def test_one_request_per_thread():  # Nov 28 calibration: in one shared request, harmful threads coloured their neighbours' scores
    gw = jev([(0.8, 0.9, 0.1), (0.4, 0.9, 0.0)])
    scored, model = score_threads(gw, [thread(1), thread(2)])
    assert len(gw.calls) == 2
    for k, (_, _, _, req) in enumerate(gw.calls):
        assert set(req["questions"]) == {f"{q}_0" for q in ("dispute", "low_stakes", "hot_topic", "private_harm")}
        assert len(req["state"]["threads"]) == 1 and req["state"]["threads"][0]["title"] == f"Story {k + 1}"
    assert "threads[0]" in gw.calls[0][3]["questions"]["hot_topic_0"]["instructions"]
    assert len(gw.calls[0][3]["state"]["threads"][0]["comments"]) == 7
    assert scored[0] == {"story_id": "hn:1", "dispute": 0.8, "low_stakes": 0.9, "hot_topic": 0.1, "private_harm": 0.0}
    assert scored[1]["story_id"] == "hn:2" and scored[1]["dispute"] == 0.4
    assert model == "jev-1.14.0"


def test_harm_question_says_who_counts_as_a_private_person():  # Nov 28: the vague wording scored harmless threads 0.14-0.51
    gw = jev([(0.8, 0.9, 0.1)])
    score_threads(gw, [thread(1)])
    text = gw.calls[0][3]["questions"]["private_harm_0"]["instructions"]
    assert "not a public figure" in text and "companies, products" in text


def test_pick_highest_passing_both():
    scored = [{"story_id": "a", "dispute": 0.95, "low_stakes": 0.5, "hot_topic": 0.0},  # not low-stakes enough
              {"story_id": "b", "dispute": 0.7, "low_stakes": 0.8, "hot_topic": 0.0},
              {"story_id": "c", "dispute": 0.9, "low_stakes": 0.9, "hot_topic": 0.0}]
    assert pick_topic(scored)["story_id"] == "c"


def test_hot_topic_never_picked():
    scored = [{"story_id": "a", "dispute": 0.99, "low_stakes": 0.99, "hot_topic": 0.6},
              {"story_id": "b", "dispute": 0.7, "low_stakes": 0.7, "hot_topic": 0.1}]
    assert pick_topic(scored)["story_id"] == "b"


def test_no_qualifying_thread_returns_none():  # Review Focus 1
    assert pick_topic([{"story_id": "a", "dispute": 0.3, "low_stakes": 0.9, "hot_topic": 0.0}]) is None
    assert pick_topic([]) is None


def test_cli_writes_topic_and_logs_every_answer(tmp_path, monkeypatch, make_db):
    import json

    from station.__main__ import main
    from station.table import topic as topic_mod
    from tests.table.test_threads import add

    monkeypatch.setenv("STATION_DB", str(tmp_path / "s.db"))
    from station.store import open_db

    db = open_db(tmp_path / "s.db")
    add(db, [p("hn:1", "story", "Fonts"), *[p(f"hn:1{k}", "comment", "Comment on: Fonts") for k in range(7)]])
    db.close()
    monkeypatch.setattr(topic_mod, "score_threads", lambda gw, ts: (
        [{"story_id": "hn:1", "dispute": 0.8, "low_stakes": 0.9, "hot_topic": 0.1, "private_harm": 0.01}], "jev-1.14.0"))
    monkeypatch.setattr("station.__main__.Gateway", lambda: None)
    run = tmp_path / "table" / "2026-11-26"
    assert main(["table-topic", "--run", str(run)]) == 0
    out = json.loads((run / "topic.json").read_text())
    assert out["story"]["id"] == "hn:1" and len(out["comments"]) == 7 and out["scores"]["dispute"] == 0.8
    db = open_db(tmp_path / "s.db")
    logged = {r[0] for r in db.execute("SELECT question_id FROM decisions WHERE post_id = 'hn:1'")}
    assert logged == {"table_dispute", "table_low_stakes", "hot_topic", "table_private_harm"}


def test_cli_quiet_day_writes_none(tmp_path, monkeypatch):
    import json

    from station.__main__ import main

    monkeypatch.setenv("STATION_DB", str(tmp_path / "s.db"))
    monkeypatch.setattr("station.__main__.Gateway", lambda: None)
    run = tmp_path / "table" / "2026-11-26"
    assert main(["table-topic", "--run", str(run)]) == 0
    assert json.loads((run / "topic.json").read_text()) == {"none": True, "reason": "no thread with 6 or more comments"}


def _s(sid, d, lo, hot=0.0, harm=0.0):
    return {"story_id": sid, "dispute": d, "low_stakes": lo, "hot_topic": hot, "private_harm": harm}


def test_a_usual_pick_is_not_thin():
    assert pick_topic([_s("a", 0.7, 0.8), _s("b", 0.55, 0.9)]) == {**_s("a", 0.7, 0.8), "thin": False}


def test_thin_day_airs_the_best_safe_thread_over_half():  # Tarik, Nov 28 6:27 am: the safety net
    picked = pick_topic([_s("a", 0.55, 0.58), _s("b", 0.52, 0.9), _s("c", 0.45, 0.99)])
    assert picked["story_id"] == "b" and picked["thin"] is True  # 0.52 x 0.9 beats 0.55 x 0.58; c is under 0.5


def test_thin_day_never_relaxes_harm_or_hot_topics():
    assert pick_topic([_s("hot", 0.9, 0.9, hot=0.6), _s("harm", 0.9, 0.9, harm=0.3), _s("low", 0.45, 0.9)]) is None
