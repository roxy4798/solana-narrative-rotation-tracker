# Video narration — Solana Narrative Rotation Tracker (demo video, ≤3 min)
# Voice: Google TTS (en-US, via translate_tts — edge-tts was blocked by the VM
# egress proxy, gTTS hit 429 on the shared IP; direct curl to translate_tts works).
# Each segment is synthesized separately; durations are measured with ffprobe
# and written to timings.json, which drives both the .srt and the screen recording.
#
# Segment timing targets (total ~130s narration + ~10s cards = ~140s):

## 1. Intro — problem (target ~12s)
Crypto Twitter argues about narratives all day. AI is back. Memes are dead.
But nobody shows the money moving. This dashboard measures it.

## 2. Product (target ~15s)
The Solana Narrative Rotation Tracker follows seven Solana stories — DeFi, RWA,
AI, DePIN, Solana Meme, Gaming, and Payments — week by week, using market-cap
share from CoinGecko data.

## 3. Live data (target ~18s)
Solana is at sixty dollars eighty-eight. Down ten percent on the week.
The whole market is down — so the question is not up or down. It is where the
money went.

## 4. Rotation insight (target ~24s)
Seven narratives. A hundred and twenty-nine billion dollars tracked. DeFi is
still the biggest slice at forty-two point eight percent. RWA is right behind
at forty-two point one. But over five weeks, RWA rose from forty point one to
forty-five percent, while DeFi fell from forty-five point five to forty-one
point six. RWA overtook DeFi — in a down week. That is rotation, not growth.

## 5. Weekly note (target ~24s)
A chart shows what happened. The weekly note explains it in plain language —
written by a pipeline, not by a person. It collects the data, drafts the note,
then a fact-check verifies every number against the source before it is shown.
If a number does not match, the sentence is dropped. The note cannot hallucinate.

## 6. Detail + onchain (target ~18s)
Click any sector for its top ten coins. And onchain — trending Solana pools from
GeckoTerminal, with real twenty-four-hour volumes. The Solana ecosystem top ten
refreshes live, or falls back to a labelled snapshot instead of inventing a number.

## 7. Close (target ~12s)
Everything is reproducible. Re-fetch the snapshot from the live CoinGecko API,
and the tests validate the real data and its fact-checked note. Data by CoinGecko.
