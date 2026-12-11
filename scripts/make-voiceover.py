#!/usr/bin/env python3
"""Voiceover for the demo video.

Synthesizes narration.md segments with Google Translate TTS via curl
(edge-tts is blocked by the VM egress proxy; gTTS hit 429 on the shared IP;
direct translate_tts requests work). Chunks sentences to <180 chars per
request, concatenates with ffmpeg, measures each segment duration with
ffprobe, and writes video/timings.json + video/voiceover.mp3.

Run: python3 scripts/make-voiceover.py
"""
import json
import re
import subprocess
import sys
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VIDEO = ROOT / "video"
VIDEO.mkdir(exist_ok=True)
TMP = VIDEO / ".tts-tmp"
TMP.mkdir(exist_ok=True)

SEGMENTS = [
    ("intro", "Crypto Twitter argues about narratives all day. AI is back. Memes are dead. But nobody shows the money moving. This dashboard measures it."),
    ("product", "The Solana Narrative Rotation Tracker follows seven Solana stories — DeFi, RWA, AI, DePIN, Solana Meme, Gaming, and Payments — week by week, using market-cap share from CoinGecko data."),
    ("live", "Solana is at sixty dollars eighty-eight. Down ten percent on the week. The whole market is down — so the question is not up or down. It is where the money went."),
    ("rotation", "Seven narratives. A hundred and twenty-nine billion dollars tracked. DeFi is still the biggest slice at forty-two point eight percent. RWA is right behind at forty-two point one. But over five weeks, RWA rose from forty point one to forty-five percent, while DeFi fell from forty-five point five to forty-one point six. RWA overtook DeFi — in a down week. That is rotation, not growth."),
    ("note", "A chart shows what happened. The weekly note explains it in plain language — written by a pipeline, not by a person. It collects the data, drafts the note, then a fact-check verifies every number against the source before it is shown. If a number does not match, the sentence is dropped. The note cannot hallucinate."),
    ("detail", "Click any sector for its top ten coins. And onchain — trending Solana pools from GeckoTerminal, with real twenty-four-hour volumes. The Solana ecosystem top ten refreshes live, or falls back to a labelled snapshot instead of inventing a number."),
    ("close", "Everything is reproducible. Re-fetch the snapshot from the live CoinGecko API, and the tests validate the real data and its fact-checked note. Data by CoinGecko."),
]


def split_chunks(text: str, limit: int = 180) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+", text)
    chunks, cur = [], ""
    for p in parts:
        if len(cur) + 1 + len(p) > limit and cur:
            chunks.append(cur)
            cur = p
        else:
            cur = (cur + " " + p).strip()
    if cur:
        chunks.append(cur)
    return chunks


def tts(text: str, out: Path) -> None:
    q = urllib.parse.quote(text)
    url = f"https://translate.google.com/translate_tts?ie=UTF-8&q={q}&tl=en&client=tw-ob"
    subprocess.run(
        ["curl", "-s", "--max-time", "30", "-A",
         "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
         url, "-o", str(out)],
        check=True,
    )
    if out.stat().st_size < 1000:
        raise RuntimeError(f"TTS failed for: {text[:60]} (got {out.stat().st_size} bytes)")


def duration(path: Path) -> float:
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    )
    return float(r.stdout.strip())


def main() -> None:
    timings = []
    seg_files = []
    for idx, (name, text) in enumerate(SEGMENTS, start=1):
        chunks = split_chunks(text)
        chunk_files = []
        for j, c in enumerate(chunks):
            f = TMP / f"seg{idx}-chunk{j}.mp3"
            tts(c, f)
            chunk_files.append(f)
        seg_mp3 = VIDEO / f"voiceover-seg{idx}.mp3"
        if len(chunk_files) == 1:
            subprocess.run(["cp", str(chunk_files[0]), str(seg_mp3)], check=True)
        else:
            lst = TMP / f"seg{idx}.txt"
            lst.write_text("".join(f"file '{c}'\n" for c in chunk_files))
            subprocess.run(
                ["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0",
                 "-i", str(lst), "-c", "copy", str(seg_mp3)],
                check=True,
            )
        d = duration(seg_mp3)
        timings.append({"id": idx, "name": name, "text": text, "duration": round(d, 2)})
        seg_files.append(seg_mp3)
        print(f"seg{idx} {name}: {d:.1f}s ({len(chunks)} chunk(s))")

    lst = TMP / "all.txt"
    lst.write_text("".join(f"file '{f}'\n" for f in seg_files))
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0",
         "-i", str(lst), "-c", "copy", str(VIDEO / "voiceover.mp3")],
        check=True,
    )
    total = sum(t["duration"] for t in timings)
    (VIDEO / "timings.json").write_text(json.dumps({"segments": timings, "total": round(total, 2)}, indent=2))
    print(f"voiceover total: {total:.1f}s -> video/voiceover.mp3, video/timings.json")


if __name__ == "__main__":
    sys.exit(main())
