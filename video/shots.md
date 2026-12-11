# Shot list — Solana Narrative Rotation Tracker demo video (1080p, ≤3 min)
# All app footage is REAL screen recording of the running app (Playwright video
# capture, scripts/record-demo.mjs). No fake UI. Title/outro cards are simple
# ffmpeg text cards. Total runtime target ~150s.

| # | Segment | Visual (real app unless noted) | Action |
|---|---------|-------------------------------|--------|
| 0 | Title card (3s) | ffmpeg card: title + "Data by CoinGecko" | static |
| 1 | Intro (~12s) | Dashboard top: header + SOL card + meta bar | slow scroll to top, hold |
| 2 | Product (~15s) | Share chart full view | hold, mouse hovers legend (DeFi, RWA) |
| 3 | Live data (~18s) | SOL card + meta bar snapshot time | click "Refresh live SOL price", hold |
| 4 | Rotation (~24s) | Share chart, then rotation table | click RWA row, table highlights |
| 5 | Weekly note (~24s) | Weekly note panel | scroll to note panel, hold on fact-check badge |
| 6 | Detail + onchain (~18s) | Sector detail (top-10) + trending pools | scroll to sector panel, then pools panel |
| 7 | Close (~12s) | Footer (method + attribution) | scroll to footer, hold |
| 8 | Outro card (3s) | ffmpeg card: repo URL + "Data by CoinGecko" | static |

# Files
- video/demo-1080p.mp4 — final video (ffprobe-verified, see BUILD_REPORT.md)
- video/demo.srt — subtitles (English), burned in
- video/narration.md — narration script (this file's source: segments 1–7)
- video/voiceover.mp3 — concatenated narration audio
- video/clips/ — raw Playwright recordings per segment
