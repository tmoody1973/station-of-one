"""Scratch (demo video plan, Task 2): the narrator's lines through the Gemini connector. Not part of the build.

The narrator is the station itself, in a voice no show on the site uses (on air: Kore, Charon, Schedar, Gacrux,
Algieba, Sulafat). Run on the Sprite, never alongside a build:
  PYTHONPATH=/home/sprite/station /home/sprite/station/.venv/bin/python demo_vo.py audition narration.json out/
  PYTHONPATH=/home/sprite/station /home/sprite/station/.venv/bin/python demo_vo.py lines narration.json out/ <Voice>
  PYTHONPATH=/home/sprite/station /home/sprite/station/.venv/bin/python demo_vo.py time - out/     (word timings for every MP3 in out/)
"""
import json
import subprocess
import sys
import time
from pathlib import Path

from station.gateway import Gateway
from station.steps.captions import to_captions, words
from station.steps.voice import synthesize_request

AUDITION = ("Iapetus", "Rasalgethi", "Puck")  # documented in docs/RESEARCH-NOTES.md; none is on air
STYLE = "confident, warm, a little wry; a radio station introducing itself; unhurried"


def request(text: str, voice: str) -> dict:
    return {"contents": [{"role": "user", "parts": [{"text": text, "speech_metadata": {"style": STYLE}}]}],
            "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {
                "languageCode": "en-US", "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}


def say(gw, text: str, voice: str, out: Path, tries: int = 3) -> float:
    for n in range(tries):  # voicing dropped connections in the Nov 28 rehearsals: one line per request, retried
        try:
            return synthesize_request(gw, request(text, voice), out)
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(3 * (n + 1))
    raise last


def timed(gw, mp3: Path) -> int:
    """Word timings (the nightly video's Deepgram call) saved beside the MP3 as Remotion captions."""
    caps = to_captions(words(gw, mp3))
    mp3.with_suffix(".captions.json").write_text(json.dumps(caps))
    return len(caps)


def main(mode: str, lines_path: str, out_dir: str, voice: str | None = None) -> None:
    out, gw = Path(out_dir), Gateway()
    if mode == "time":
        print(json.dumps({m.name: timed(gw, m) for m in sorted(out.glob("*.mp3"))}))
        return
    lines = json.loads(Path(lines_path).read_text())
    if mode == "audition":
        done = {v: say(gw, lines[0]["text"], v, out / f"audition-{v}.wav") for v in AUDITION}
    else:
        done = {x["id"]: say(gw, x["text"], voice, out / f"vo-{x['id']}.wav") for x in lines}
    for wav in out.glob("*.wav"):  # MP3 for Deepgram and for the video
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav), "-b:a", "192k", str(wav.with_suffix(".mp3"))], check=True)
    print(json.dumps(done))


if __name__ == "__main__":
    main(*sys.argv[1:])
