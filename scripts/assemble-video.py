#!/usr/bin/env python3
"""Assemble video/demo-1080p.mp4 from Playwright clips + voiceover + subtitles.

Pipeline (all local ffmpeg, no cloud):
  1. Title card (3s) + outro card (3s) via ffmpeg drawtext on the app's dark palette.
  2. Each Playwright clip (webm, 1920x1080) is trimmed: skip the first 2s (page
     load), then take exactly its narration segment's duration.
  3. Concatenate: title + 7 clips + outro (all 1920x1080, 30fps, yuv420p).
  4. Voiceover (video/voiceover.mp3) delayed 3s (title card is silent).
  5. Subtitles (video/demo.srt) burned in with the subtitles filter.
  6. Output: video/demo-1080p.mp4 (H.264 + AAC), verified with ffprobe.

Run: python3 scripts/assemble-video.py   (after record-demo.mjs)
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VIDEO = ROOT / "video"
CLIPS = VIDEO / "clips"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
W, H = 1920, 1080


def run(cmd, **kw):
    print("+", " ".join(str(c) for c in cmd[:6]), "...")
    subprocess.run(cmd, check=True, **kw)


def card(path: Path, lines: list[tuple[str, int, str]], duration: float = 3.0):
    """Render a title card with ffmpeg drawtext."""
    filt = f"color=c=0x0d1117:s={W}x{H}:d={duration},format=yuv420p"
    for text, size, y in lines:
        safe = text.replace("'", "").replace(":", "\\:")
        filt += (
            f",drawtext=fontfile={FONT}:text='{safe}':fontsize={size}:"
            f"fontcolor=white:x=(w-text_w)/2:y={y}:shadowcolor=black:shadowx=2:shadowy=2"
        )
    filt += ",fps=30"
    run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", filt,
         "-t", str(duration), "-c:v", "libx264", "-pix_fmt", "yuv420p", str(path)])


def main() -> int:
    timings = json.loads((VIDEO / "timings.json").read_text())
    seg_names = ["intro", "product", "live", "rotation", "note", "detail", "close"]
    seg_durs = {s["name"]: s["duration"] for s in timings["segments"]}

    # Playwright names videos by page; sort by mtime (recording order).
    webms = sorted(CLIPS.glob("*.webm"), key=lambda p: p.stat().st_mtime)
    if len(webms) < 7:
        print(f"ERROR: expected 7 clips in {CLIPS}, found {len(webms)}")
        return 1
    webms = webms[:7]

    tmp = VIDEO / ".assemble-tmp"
    tmp.mkdir(exist_ok=True)

    card(tmp / "title.mp4", [
        ("Solana Narrative Rotation Tracker", 72, 420),
        ("Which Solana story is winning this week?", 40, 540),
        ("Data by CoinGecko", 32, 640),
    ])
    card(tmp / "outro.mp4", [
        ("Data by CoinGecko", 56, 440),
        ("github.com/roxy4798/solana-narrative-rotation-tracker", 34, 540),
        ("Not financial advice.", 28, 620),
    ])

    parts = [tmp / "title.mp4"]
    for name, webm in zip(seg_names, webms):
        out = tmp / f"seg-{name}.mp4"
        run(["ffmpeg", "-y", "-v", "error", "-ss", "2", "-i", str(webm),
             "-t", str(seg_durs[name]), "-vf", f"scale={W}:{H},fps=30,format=yuv420p",
             "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", str(out)])
        parts.append(out)
    parts.append(tmp / "outro.mp4")

    lst = tmp / "concat.txt"
    lst.write_text("".join(f"file '{p}'\n" for p in parts))
    silent = tmp / "silent.mp4"
    run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0",
         "-i", str(lst), "-c", "copy", str(silent)])

    # Subtitles + delayed voiceover
    final = VIDEO / "demo-1080p.mp4"
    sub = (VIDEO / "demo.srt").as_posix().replace("'", "")
    run(["ffmpeg", "-y", "-v", "error", "-i", str(silent),
         "-itsoffset", "3", "-i", str(VIDEO / "voiceover.mp3"),
         "-filter_complex",
         f"[0:v]subtitles='{sub}':force_style='PlayResX=1920,PlayResY=1080,FontName=DejaVu Sans,FontSize=30,"
         "PrimaryColour=&HFFFFFF,OutlineColour=&H80000000,BorderStyle=1,Outline=2,"
         "Alignment=2,MarginV=40'[v]",
         "-map", "[v]", "-map", "1:a", "-c:v", "libx264", "-preset", "veryfast",
         "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-af", "apad",
         "-shortest", str(final)])
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0",
                        "-show_entries", "stream=width,height,r_frame_rate",
                        "-show_entries", "format=duration",
                        "-of", "default=noprint_wrappers=1", str(final)],
                       capture_output=True, text=True, check=True)
    print(r.stdout)
    print(f"done -> {final}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
