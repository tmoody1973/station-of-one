"""Plan B2, Task 3: what the host says between songs."""
import sqlite3
from datetime import datetime
from zoneinfo import ZoneInfo

from station.config import load_prefs
from station.radio.breaks import CUT_AT, id_text, script_for
from station.radio.model import load_station, open_radio
from station.store import SCHEMA
from tests.fakes import FakeGateway, ok

PREFS = load_prefs()
CHI = ZoneInfo("America/Chicago")
ST = load_station("jazz")
PREV = [{"artist": "Nubya Garcia", "title": "Pace"}, {"artist": "Kokoroko", "title": "Abusey Junction"}]
NEXT = {"artist": "Alfa Mist", "title": "Keep On"}
FACTS = [{"text": "Pace is on Nubya Garcia's 2020 album Source, released on Concord Jazz.",
          "source_url": "https://example.org/source-review", "source_name": "example.org"}]
GOOD = ("That was Kokoroko with Abusey Junction, and before it Nubya Garcia with Pace. Pace is on her 2020 album Source, "
        "released on Concord Jazz, according to example dot org. I found it in the station's library. "
        "Coming up, Alfa Mist with Keep On.")


def db():
    d = sqlite3.connect(":memory:")
    d.executescript(SCHEMA)
    open_radio(d)
    return d


def gw(script=GOOD, beyond=0.05):
    return FakeGateway({("POST", "ollama", "/api/chat"): [ok({"message": {"content": script}})] * 3,
                        ("POST", "typesafe", "/v1/systemone"): [ok({"model": "jev-1", "answers": {"beyond_facts": {"type": "noul", "noul": beyond}}})] * 3})


def item(kind, hhmm="12:20"):
    h, m = (int(x) for x in hhmm.split(":"))
    return {"kind": kind, "candidate_id": None, "starts_at": datetime(2026, 11, 28, h, m, tzinfo=CHI).isoformat()}


def test_break_names_what_played_and_one_fact():
    out = script_for(gw(), db(), ST, item("break"), PREV, NEXT, PREFS, FACTS)
    assert "Abusey Junction" in out["text"] and out["sources"] == [{"url": FACTS[0]["source_url"], "name": "example.org"}]


def test_script_beyond_facts_is_cut():  # B2 Focus 2: Jev says the script claims more than its facts
    d = db()
    out = script_for(gw(beyond=0.96), d, ST, item("break"), PREV, NEXT, PREFS, FACTS)
    assert out["sources"] == [] and "Concord" not in out["text"] and "Abusey Junction" in out["text"] and "Alfa Mist" in out["text"]
    assert d.execute("SELECT COUNT(*) FROM decisions WHERE question_id = 'break:beyond_facts'").fetchone()[0] == 1
    assert CUT_AT == 0.85                                              # check 24's calibration


def test_no_facts_means_plain_back_announce():
    g = gw()
    out = script_for(g, db(), ST, item("backsell"), PREV, NEXT, PREFS, [])
    assert out["sources"] == [] and "Abusey Junction" in out["text"] and not g.calls   # no model when there is nothing to say


def test_id_lines_from_preferences():
    texts = {id_text(ST, PREFS, n) for n in range(4)}
    assert all(t.startswith("ONE Jazz.") for t in texts)
    assert {t.split(". ", 1)[1] for t in texts} == set(PREFS.station.id_lines_newscast)


def test_tease_promises_news_only_before_a_newscast_hour():
    day = script_for(gw(), db(), ST, item("id_tease", "12:30"), PREV, NEXT, PREFS, FACTS)["text"]
    night = script_for(gw(), db(), ST, item("id_tease", "21:30"), PREV, NEXT, PREFS, FACTS)["text"]
    assert "news" in day.lower() and "news" not in night.lower()


def test_script_never_reads_urls():
    out = script_for(gw(script=GOOD + " Read more at https://example.org/x"), db(), ST, item("break"), PREV, NEXT, PREFS, FACTS)
    assert "http" not in out["text"]


def test_jev_sees_the_playlist():  # rehearsal, Nov 27 9:40 pm: without it, every named song looked like an unsupported claim (0.94)
    g = gw()
    script_for(g, db(), ST, item("break"), PREV, NEXT, PREFS, FACTS)
    body = next(b for m, p, path, b in g.calls if p == "typesafe")
    assert body["state"]["playlist"] == {"just_played": PREV, "next": NEXT}
    assert "mood" in body["questions"]["beyond_facts"]["instructions"]



def test_jev_checks_sources_too():  # review I3b: a fact credited to the wrong source
    g = gw()
    script_for(g, db(), ST, item("break"), PREV, NEXT, PREFS, FACTS)
    body = next(b for m, p, path, b in g.calls if p == "typesafe")
    assert body["state"]["facts"] == [{"fact": FACTS[0]["text"], "source": "example.org"}]
    assert "wrong source" in body["questions"]["beyond_facts"]["instructions"]


def test_writer_knows_which_song_was_last():  # Rhythm Lab, 11:40 pm: "That was Nxt Msg… and before that Top Again" (backwards)
    g = gw()
    script_for(g, db(), ST, item("break"), PREV, NEXT, PREFS, FACTS)
    import ast
    sent = ast.literal_eval(next(b for m, p, path, b in g.calls if p == "ollama")["messages"][-1]["content"])
    assert sent["last_song"] == PREV[-1] and sent["song_before"] == PREV[-2] and "just_played" not in sent


# --- clock sync, Task 1: breaks fill their slot (the host talks to time) ---
def _asked(g):
    import ast
    body = next(b for m, p, path, b in g.calls if p == "ollama")
    return body["messages"][0]["content"], ast.literal_eval(body["messages"][-1]["content"])


def test_break_written_to_its_slot():
    long_, short = gw(), gw()
    script_for(long_, db(), ST, item("break"), PREV, NEXT, PREFS, FACTS, target_s=80)
    script_for(short, db(), ST, item("break"), PREV, NEXT, PREFS, FACTS, target_s=25)
    # the writer writes about 60% of what it is asked for (check 27), so it is asked for the slot's words / 0.6
    assert "about 333 words" in _asked(long_)[0] and "about 104 words" in _asked(short)[0]
    capped = gw()
    script_for(capped, db(), ST, item("break"), PREV, NEXT, PREFS, FACTS, target_s=300)
    assert "about 375 words" in _asked(capped)[0]                       # 90 s at most


def test_long_slot_may_use_two_facts():
    three = FACTS + [{**FACTS[0], "text": f"Fact {i}.", "source_url": f"https://example.org/{i}"} for i in (2, 3)]
    long_, short = gw(), gw()
    script_for(long_, db(), ST, item("break"), PREV, NEXT, PREFS, three, target_s=80)
    script_for(short, db(), ST, item("break"), PREV, NEXT, PREFS, three, target_s=25)
    assert len(_asked(long_)[1]["facts"]) == 3 and "one or two facts" in _asked(long_)[0]
    assert len(_asked(short)[1]["facts"]) == 2 and "exactly one fact" in _asked(short)[0]


def test_a_script_too_long_for_its_slot_falls_back_to_plain():  # never run into the next song (clock sync)
    long_script = GOOD + " " + " ".join(["The groove keeps rolling here on the station tonight."] * 9)   # about 120 words
    out = script_for(gw(long_script), db(), ST, item("break"), PREV, NEXT, PREFS, FACTS, target_s=25)  # 25 s holds ~62 words
    assert out["sources"] == [] and "Abusey Junction" in out["text"] and len(out["text"].split()) < 60


def _n(text):
    return len(text.split())


def test_a_short_break_is_filled_to_its_slot_with_set_lines():  # check 27: the writer writes 30-50 words whatever it's asked
    out = script_for(gw(), db(), ST, item("break", "12:20"), PREV, NEXT, PREFS, FACTS, target_s=40)   # 40 s holds ~100 words
    assert out["text"].startswith(GOOD)                              # the host's own break comes first, unchanged
    assert f"It's 12:20 pm on {ST.name}." in out["text"]             # a time check: no claims
    assert _n(GOOD) < _n(out["text"]) <= 100                         # longer, never past the slot
    assert out["text"].count("Keep On") == 1                         # the next song is not announced twice


def test_filling_never_runs_past_the_slot():
    out = script_for(gw(), db(), ST, item("break"), PREV, NEXT, PREFS, FACTS, target_s=22)   # 22 s holds 55 words
    assert _n(out["text"]) <= 55


def test_the_plain_back_announce_is_filled_too():
    out = script_for(gw(), db(), ST, item("backsell"), PREV, NEXT, PREFS, [], target_s=30)   # no facts: the plain one
    assert out["text"].startswith("That was") and "It's 12:20 pm" in out["text"] and _n(out["text"]) <= 75


def test_no_slot_no_filling_and_ids_are_never_filled():
    assert script_for(gw(), db(), ST, item("break"), PREV, NEXT, PREFS, FACTS)["text"] == GOOD
    out = script_for(gw(), db(), ST, item("id", "12:00"), PREV, NEXT, PREFS, FACTS, target_s=60)
    assert "It's 12" not in out["text"]
