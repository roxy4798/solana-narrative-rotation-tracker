# Demo script — Solana Narrative Rotation Tracker (≤ 3 minutes)

Target: judges on the Analytics, Data & Media track. Flow: problem → live data → insight → proof.
All numbers below are the real snapshot values (10 Dec 2026, 14:19 WIB); re-check the header
timestamp on screen before presenting.

## 0:00–0:25 — The problem (show the header)

> “Crypto Twitter argues about narratives all day — ‘AI is back’, ‘memes are dead’ — but nobody
> shows the money moving. This dashboard measures it: market-cap share of seven Solana narratives,
> week by week, from CoinGecko data.”
>
> **Click:** nothing yet — point at the header. “SOL is $60.88, down 10.2% on the week. The whole
> market is down — so the interesting question is not up or down, it is *where the money went*.”

## 0:25–1:10 — The rotation (share chart + table)

> “Seven narratives, $129.26 billion tracked. DeFi is still the biggest slice at 42.8%, RWA is
> right behind at 42.1%.”
>
> **Click:** the share chart. “But look at the five-week series: RWA went from 40.1% to 45.0%
> while DeFi fell from 45.5% to 41.6%. RWA overtook DeFi — in a down week. That is rotation, not
> growth.”
>
> **Click:** a row in the rotation table (e.g. RWA). “Every number has a unit and a source — market
> cap in USD, share change in percentage points, 7-day change market-cap-weighted. Click any sector
> and you get its top-10 coins.”

## 1:10–2:10 — The weekly note (the differentiator)

> “A chart tells you what happened. The weekly note tells you in plain language — and it is
> written by a pipeline, not by me.”
>
> **Scroll to the Weekly note panel.** “LangGraph: collect the data, draft the note, then a
> fact-check node verifies *every* number in the draft against the source data before it is shown.
> See the badge: fact-check passed, N numbers verified, 0 failed. If a number does not match, the
> sentence is dropped — the note cannot hallucinate.”
>
> **Point:** “Interpretation is labelled ‘Our read’ and kept separate from facts. The note says
> RWA gained share while the total was flat — money rotating between narratives, not entering.”

## 2:10–2:45 — Solana onchain + live proof

> **Scroll down.** “Solana onchain: trending pools on network `solana` from GeckoTerminal — real
> DEX pools, real 24-hour volumes. And the Solana-ecosystem top 10 refreshes live from CoinGecko;
> if the live call fails it falls back to the labelled snapshot instead of inventing a number.”
>
> **Click:** “Refresh live SOL price” — the header updates from the live API (or shows an honest
> failure state).

## 2:45–3:00 — Close

> “Everything is reproducible: `npm run fetch-data` re-fetches the snapshot from the live API with
> the official CoinGecko SDK, and the tests include one that validates the real snapshot and its
> fact-checked note. Data by CoinGecko — and the code, the method and the checks are all in the repo.”
>
> **End on the footer** (method + attribution visible).

## Backup answers (if asked)

- *“Is the data live?”* — “The snapshot is labelled with its fetch time (header). SOL price and
  the universe top-10 refresh live; the sector history is a snapshot because the free tier
  rate-limits history calls — the app says so instead of pretending.”
- *“Why is RWA so big?”* — “Top-10 sum per CoinGecko category. RWA's top coin is Figure Heloc;
  the method is in the footer and the script — run it yourself.”
- *“What if the note is wrong?”* — “The fact-check badge shows the count. The tamper test in the
  test suite proves a wrong number fails the check.”
