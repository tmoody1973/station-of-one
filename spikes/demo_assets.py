"""Scratch (demo video plan, Tasks 3-4): the demo video's audio clips and its props file. Not part of the build.

Cuts the real station audio (public MP3s, downloaded to video/public/demo/raw) at word boundaries measured by
Deepgram, matches loudness, and writes video/public/demo/props.json: clips with captions from the scripts' own
words, the narration with its word timings, the live captures (spikes/demo_capture.mjs) and the facts on screen.
  python3 spikes/demo_assets.py <Voice>
"""
import json
import re
import subprocess
import sys
from pathlib import Path

DEMO = Path(__file__).resolve().parents[1] / "video" / "public" / "demo"
RAW, AUDIO = DEMO / "raw", DEMO / "audio"
LOUD = "loudnorm=I=-16:TP=-1.5:LRA=11"

# (file, source, start s, end s, speaker, phrases as (words exactly as scripted, start s, end s) inside the cut)
CLIPS = {
    "newsOpen": ("news.mp3", 1.85, 8.95, "Host", [("ONE, 1.0 FM.", 0.15, 1.99), ("One station, one listener.", 1.99, 3.99),  # after the sting
                                                ("It's eight o'clock.", 3.99, 4.95), ("Here's the last hour on your internet.", 4.95, 6.95)]),
    "newsLead": ("news.mp3", 8.78, 15.10, "Host", [("A post on Hacker News says Audible has taken away", 0.02, 2.74),
                                                 ("the download option for audiobooks", 2.74, 4.50), ("that customers have already purchased.", 4.50, 6.10)]),
    "theories": ("table.mp3", 26.35, 28.55, "Uncle", [("Oh, I have theories.", 0.13, 2.05)]),
    "claim": ("table.mp3", 52.45, 66.85, "Anchor", [("Another poster describes the model as extremely lazy,", 0.15, 4.07),
                                                   ("where it offers to do something", 4.31, 5.51), ("and then claims the message got cut off", 5.51, 7.83),
                                                   ("when asked to proceed.", 7.83, 9.27), ("Jev's ruling.", 9.91, 10.71), ("That claim: 72% likely true.", 11.13, 14.17)]),
    "idtease": ("idtease.mp3", 0.0, 4.75, "Rhythm Lab host", [("Rhythm Lab.", 0.0, 1.12), ("Listener-supported.", 1.28, 2.56), ("Listener, singular.", 3.04, 4.40)]),
    "brk": ("break.mp3", 0.10, 9.20, "Rhythm Lab host", [("That was Disclosure with “She's Gone, Dance On.”", 0.14, 3.58),
                                                        ("According to Apple Music,", 4.30, 5.42), ("the single came out on the 29th of May, 2024.", 5.42, 8.94)]),
}


def seconds(path: Path) -> float:
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                                capture_output=True, text=True, check=True).stdout)


def words(phrases) -> list[dict]:
    """Word captions: each scripted phrase's words spread evenly over the window Deepgram measured for it."""
    caps = []
    for text, a, b in phrases:
        ws = text.split()
        step = (b - a) / len(ws)
        for i, w in enumerate(ws):
            caps.append({"text": ("" if not caps else " ") + w, "startMs": round((a + i * step) * 1000), "endMs": round((a + (i + 1) * step) * 1000),
                         "timestampMs": round((a + (i + 0.5) * step) * 1000), "confidence": None})
    return caps


def scripted(text: str, heard: list[dict]) -> list[dict]:
    """The line's own words on Deepgram's timings (it mishears names: "Tarex", "Jeb"). Word for word when the counts
    match; otherwise each scripted word takes the timing of the heard word at the same place in the line."""
    ws, n = text.split(), len(heard)
    pick = lambda i: heard[i] if len(ws) == n else heard[round(i * (n - 1) / max(1, len(ws) - 1))]
    return [{**pick(i), "text": ("" if i == 0 else " ") + w} for i, w in enumerate(ws)]


def encode(src: Path, out: Path, start: float | None = None, end: float | None = None) -> dict:
    cut = [] if start is None else ["-ss", f"{start}", "-to", f"{end}"]
    fade = f"afade=t=in:d=0.03,afade=t=out:st={max(0.0, (end - start if start is not None else seconds(src)) - 0.05)}:d=0.05,{LOUD}"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *cut, "-i", str(src), "-af", fade, "-ar", "44100", "-ac", "1", str(out.with_suffix(".wav"))], check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(out.with_suffix(".wav")), "-b:a", "192k", str(out.with_suffix(".mp3"))], check=True)
    return {"src": f"demo/audio/{out.stem}.mp3", "wav": f"demo/audio/{out.stem}.wav", "ms": round(seconds(out.with_suffix(".wav")) * 1000)}


def first_add(marks: dict) -> dict:
    """The first record the meeting added, as the page shows it: title, artist, where it went, Jev's probability."""
    for row, title in zip(marks.get("row", []), marks.get("rowTitle", [])):
        m = re.match(re.escape(title["text"]) + r"\s*(.*?)\s*add\s+new\s*→\s*(\w+)\s+([\d.]+)", row["text"])
        if m:
            return {"title": title["text"], "artist": m.group(1), "to": m.group(2), "p": float(m.group(3)), "mark": {k: row[k] for k in "xywh"} | {"text": ""}}
    return {}


def read_facts(shots: dict) -> dict:
    """Every number the video shows, read from the captured pages' own text (never typed by hand)."""
    def find(pattern: str, text: str, cast=int):
        m = re.search(pattern, text)
        return cast(m.group(1).replace(",", "")) if m else None
    text = lambda shot, mark: " ".join(m["text"] for m in shots.get(shot, {}).get("marks", {}).get(mark, []))
    hour, front, control = text("hour", "box") + " " + text("hour", "count"), text("front", "box") + " " + text("front", "count"), text("control8", "step")
    hour_text = shots.get("hour", {}).get("text", "")
    cps = subprocess.run(["sprite", "checkpoint", "list", "-s", "brave-indigo-lion"], capture_output=True, text=True).stdout.splitlines()
    return {
        "hourLabel": shots.get("hour", {}).get("title", "").split("·")[0].strip(),
        "postsHour": find(r"([\d,]+) new posts read", hour), "airedHour": find(r"(\d+) stories aired", hour),
        "postsToday": find(r"Today so far ([\d,]+) posts", front), "airedToday": find(r"(\d+) made air", front), "notAiredToday": find(r"([\d,]+) did not", front),
        "decisions": find(r"(\d+) typed decisions", control), "buildTime": find(r"Build time\s*(\d+:\d+)", text("control8", "tile"), str),
        "leadScore": find(r"Jev: (\d+)% likely", shots.get("hour", {}).get("text", "")), "leadHeadline": (shots.get("story", {}).get("marks", {}).get("heads") or [{"text": ""}])[0]["text"],
        "correctionsCalled": find(r"called (\d+) stor", front), "correctionsStill": find(r"(\d+) (?:was|were) still", front),
        "airedScores": [int(x) for x in re.findall(r"Jev: (\d+)% likely", hour_text)[:1] +  # the lead, then each card under "also this hour"
                        re.findall(r"(\d+)%", hour_text.lower().split("also this hour")[-1].split("today")[0])],
        "meetingRow": first_add(shots.get("meeting", {}).get("marks", {})),
        "meetingAdds": sum(1 for m in shots.get("meeting", {}).get("marks", {}).get("act", []) if m["text"].lower().startswith("add")),
        "steps": [m["text"] for m in shots.get("control8", {}).get("marks", {}).get("step", [])],
        "checkpoints": [c.rstrip() for c in cps if re.match(r"\s*v\d+", c)][:6],
        "ruling": find(r"(\d+)% likely true", " ".join(t for t, _, _ in CLIPS["claim"][4])), "captured": (shots.get("front", {}).get("captured") or "")[:10],
    }


def main(voice: str) -> None:
    clips = {}
    for name, (src, a, b, speaker, phrases) in CLIPS.items():
        clips[name] = {**encode(RAW / src, AUDIO / name, a, b), "speaker": speaker, "caps": words(phrases)}
    clips["sting"] = {**encode(Path(__file__).resolve().parents[1] / "assets" / "sting.wav", AUDIO / "sting"), "speaker": "", "caps": []}
    vo = {}
    for line in json.loads((Path(__file__).resolve().parents[1] / "video" / "src" / "demo" / "narration.json").read_text()):
        mp3 = RAW / f"vo-{voice}" / f"vo-{line['id']}.mp3"
        if not mp3.exists():
            continue
        caps = scripted(line.get("caption", line["text"]), json.loads(mp3.with_suffix(".captions.json").read_text()))
        vo[line["id"]] = {**encode(mp3, AUDIO / f"vo-{line['id']}"), "speaker": "", "caps": caps, "text": line["text"]}
    shots = json.loads((DEMO / "shots" / "shots.json").read_text()) if (DEMO / "shots" / "shots.json").exists() else {}
    for s in shots.values():  # paths as Remotion's staticFile() wants them
        for t in s["tiles"]:
            t["src"] = "demo/shots/" + t["src"].split("/")[-1]
        if s.get("bar"):
            s["bar"]["src"] = "demo/shots/" + s["bar"]["src"].split("/")[-1]
    facts = read_facts(shots)
    said = CLIPS["brk"][4][0][0].split()[2]  # the artist the break back-announces
    if shots and not any(said.lower() in m["text"].lower() for m in shots.get("rhythm", {}).get("marks", {}).get("brk", [])):
        raise SystemExit(f"The host break in the audio ({said}) is not on the captured Rhythm Lab page: cut a break that is.")
    bed = "demo/audio/bed.mp3" if (AUDIO / "bed.mp3").exists() else None
    (DEMO / "props.json").write_text(json.dumps({"voice": voice, "vo": vo, "clips": clips, "shots": shots, "facts": facts, "bed": bed}))
    print(json.dumps({"clips": {k: v["ms"] for k, v in clips.items()}, "vo": {k: v["ms"] for k, v in vo.items()}, "shots": len(shots), "bed": bed}))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "Iapetus")
