#!/usr/bin/env python3
"""Build video/demo.srt from video/timings.json.

Timeline: 3s title card, then segments 1-7 back-to-back, then 3s outro card.
Subtitles cover the narration only (title/outro cards have no speech).
Run: python3 scripts/make-srt.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VIDEO = ROOT / "video"


def fmt(t: float) -> str:
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def main() -> None:
    timings = json.loads((VIDEO / "timings.json").read_text())
    lines = []
    t = 3.0  # title card
    for i, seg in enumerate(timings["segments"], start=1):
        start, end = t, t + seg["duration"]
        lines.append(f"{i}\n{fmt(start)} --> {fmt(end)}\n{seg['text']}\n")
        t = end  # segments are back-to-back in both audio and video
    out = VIDEO / "demo.srt"
    out.write_text("\n".join(lines))
    print(f"wrote {out} ({len(lines)} cues, narration ends at {t:.1f}s)")


if __name__ == "__main__":
    main()
