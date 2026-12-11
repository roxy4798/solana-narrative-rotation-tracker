# Solana Narrative Rotation Tracker

**Which Solana story is winning this week — measured in market-cap share, not hype.**

A dashboard for the **CoinGecko Long Tail hackathon — Analytics, Data & Media track** that tracks how
market-cap share rotates between seven Solana narratives (DeFi, RWA, AI, DePIN, Solana Meme, Gaming,
Payments) week by week, and auto-writes a weekly note from the data — with every number in the note
verified against its source before it is shown.

![Dashboard overview](screenshots/01-overview.png)
![Weekly note with fact-check](screenshots/02-weekly-note.png)
![Sector detail](screenshots/03-sector-detail.png)

Live data in the screenshots (snapshot 10 Dec 2026, 14:19 WIB): SOL **$60.88** (24h +1.0%, 7d −10.2%);
tracked sectors total **$129.26B**; DeFi **42.8%** vs RWA **42.1%** of tracked share — and in the
5-week series RWA overtook DeFi (40.1% → 45.0% while DeFi fell 45.5% → 41.6%). Every number on the
page is reproducible from the live API — see [Reproduce the numbers](#reproduce-the-numbers).

> **Data by [CoinGecko](https://www.coingecko.com/)** · [CoinGecko API](https://www.coingecko.com/en/api) ·
> Not financial advice. Labels and scores on this page are ours, not CoinGecko's.

## What it does

1. **Sector-share chart** (TradingView Lightweight Charts) — share of tracked-sector market cap for
   each of the 7 narratives over 5 weeks, with click-to-toggle series.
2. **Rotation this week** — 1-week share change in percentage points (Lightweight Charts histogram)
   plus a sortable rotation table (market cap, share, 7d/30d change, top coin, top gainer/loser).
3. **Weekly note** — auto-written by a **LangGraph** pipeline (collect → draft → fact-check → finalize).
   The fact-check node verifies every `$`-figure, `%` and percentage-point in the draft against the
   source data; the pass/fail result and the number of checked figures are displayed on the page.
   Interpretation is labelled “Our read” and kept separate from facts.
4. **Sector detail** — click any sector for its top-10 coins (price, market cap, volume, 24h/7d/30d).
5. **Solana onchain** — trending pools on network `solana` (GeckoTerminal) and a live Solana-ecosystem
   top-10 (refreshable, TanStack Query cached, falls back to the snapshot on failure).
6. **Honest data states** — every panel shows its source, unit and update time; loading / error / empty
   states everywhere; no mock data in the demo path. If the live API is unreachable, the labelled
   snapshot is shown instead of invented numbers.

## Setup

```bash
# 1. Requirements: Node.js 24+, npm
node --version   # v24.x

# 2. Install
npm ci

# 3. (Optional) copy .env.example to .env — the app runs fully WITHOUT any key
cp .env.example .env

# 4. (Optional) refresh the data snapshot from the live CoinGecko API
npm run fetch-data

# 5. Run
npm run dev      # http://localhost:5173
npm run build    # typecheck + production build -> dist/
npm run preview  # serve the production build
npm test         # Vitest unit tests (8 tests)
npm run test:e2e # Playwright end-to-end (needs: npx playwright install chromium)
npm run lint     # Biome check
```

## Environment variables

See [`.env.example`](.env.example). All are optional:

| Variable | Purpose |
| --- | --- |
| `VITE_COINGECKO_DEMO_API_KEY` / `COINGECKO_DEMO_API_KEY` | CoinGecko demo/Analyst key — raises rate limits. Without it the app uses the keyless public API. |
| `VITE_OPENAI_API_KEY` | Optional LLM rewrite for the weekly-note draft node. Without it the note uses the deterministic template; the fact-check node verifies the note either way. |
| `VITE_SENTRY_DSN` | Optional Sentry error tracking. Without it errors are only shown in the UI. |

Never commit a real key. `.env` is gitignored; `gitleaks`/`git-secrets` guidance is in the CI notes below.

## How CoinGecko API is used

CoinGecko is the core of the product — every number on the dashboard comes from it, fetched with the
**official TypeScript SDK** [`@coingecko/coingecko-typescript`](https://www.npmjs.com/package/@coingecko/coingecko-typescript)
(v9.1.0, verified against the installed package types and the live docs via the CoinGecko Docs MCP):

| UI element | Endpoint (SDK method) |
| --- | --- |
| Solana universe, sector top-10s, SOL price | `GET /coins/markets` — `client.coins.markets.get()` (`category=solana-ecosystem` and 7 narrative categories) |
| 5-week share series | `GET /coins/{id}/market_chart?days=30` — `client.coins.marketChart.get()` (top-3 coins per sector, daily market caps) |
| Category cross-check | `GET /coins/categories` — `client.coins.categories.get()` |
| Trending Solana pools | GeckoTerminal `GET /networks/solana/trending_pools` (public, no key) — the path the CoinGecko Agent Skill prescribes, because keyless `/onchain` calls on `api.coingecko.com` return 401 |
| Live refresh (header + universe) | `GET /coins/markets` (SOL + `solana-ecosystem`), via TanStack Query |

**Methodology (also shown in the app footer).** Sector market cap = sum of the top-10 coins in each
CoinGecko category. The weekly series = sum of the top-3 coins per sector, sampled from 30-day daily
market-cap history. Shares are computed within the 7 tracked sectors only. One CoinGecko quirk is
handled explicitly: the API reports `market_cap: null` for the `solana-ecosystem` category, so the
Solana universe is measured directly from `/coins/markets?category=solana-ecosystem`.

**Rate limits & caching.** Free tier is strict (we hit 429s while fetching). The fetch script waits
12 s between calls with 429 retry/backoff; the browser client enforces a 6 s minimum gap between live
calls plus a 10-minute cache, and TanStack Query adds stale-while-revalidate, dedupe and retry. The
shipped snapshot (`public/data/snapshot.json`, fetched 10 Dec 2026 14:19 WIB) is labelled with its
fetch time and is never presented as live.

## How Solana is used

- **Universe:** the `solana-ecosystem` CoinGecko category (top 50 by market cap) is the population the
  dashboard is about; SOL price is the header metric.
- **Narratives:** seven categories anchored in the Solana ecosystem, including the Solana-native
  `solana-meme-coins` category.
- **Onchain:** trending pools from GeckoTerminal on network id **`solana`** (`/networks/solana/trending_pools`),
  with 24h volume, 24h price change and reserves.
- No onchain program is used — this is an analytics product, so no Anchor/Trident program was invented
  for it. No wallet connection, no transactions, no real money anywhere (demo/paper only).

## Reproduce the numbers

```bash
npm run fetch-data   # re-fetches public/data/snapshot.json from the live API (official SDK)
npm test             # includes a test that validates the real snapshot + a fact-checked note on it
```

The snapshot file records `fetchedAt`, `source` and `methodology` alongside the data.

## Skills & libraries used

| Skill / library | What it is | What improved because of it |
| --- | --- | --- |
| **CoinGecko Agent Skill** (`npx skills add coingecko/skills -g -y`, installed at `~/.agents/skills/coingecko`) | Official skill: read live docs per request, never state market figures from memory | Correct endpoints/plan limits (keyless vs demo vs pro); the GeckoTerminal fallback for keyless onchain calls; SDK method names verified from live docs, not memory |
| **CoinGecko Docs MCP** (`https://docs.coingecko.com/mcp`) | Docs search MCP, used via `tools/list` + `search_coingecko_api` | Verified SDK rules + method lookup live. **Live-data MCP** (`https://mcp.pro-api.coingecko.com/mcp`) requires a Pro/Analyst token — not available in this environment (no key yet), so it was *not* used; recorded, not faked |
| **Official CoinGecko TypeScript SDK** `@coingecko/coingecko-typescript` 9.1.0 | Official client | Type-safe calls; keyless mode works by explicitly omitting the demo-key header per request (verified live: SOL $60.93) |
| **TradingView Lightweight Charts** `lightweight-charts` 5.4.0 | Professional charting | Share chart (area series per sector) + rotation histogram — replaces a hand-rolled chart |
| **LangGraph** `@langchain/langgraph` 1.7.8 | Agent-framework state machine | Weekly note as an explicit graph (collect → draft → fact-check → finalize) with state + retry; the fact-check gate is the product's trust feature |
| **TanStack Query** `@tanstack/react-query` 5.108.7 | Server-state fetching/caching | All live CoinGecko calls: stale-while-revalidate, dedupe, retry with backoff, 10-min cache |
| **Zod** `zod` 4.6.7 | Runtime validation | Every API payload is validated before render; bad data shows an error, never a wrong number |
| **Sentry** `@sentry/react` 11.25.0 | Error tracking (DSN optional) | Real error boundary + reporting when a DSN is configured; app works fully without one |
| **Biome** `@biomejs/biome` 2.6.10 | Linter + formatter | `npm run lint` (also in CI); replaced the template's oxlint |
| **Vitest** + **Playwright** | Unit + E2E tests | 8 unit tests (rotation math, note fact-check incl. a tamper test, real-snapshot validation) + 2 E2E tests for the main flow |

**Agent framework choice (one framework only): LangGraph.** The weekly note is a small deterministic
pipeline with explicit state, a retry loop and a verification gate — LangGraph models exactly that.
Mastra (full app/agent framework) and ElizaOS (multi-agent runtime) were evaluated and rejected as
overkill for one pipeline; the Vercel AI SDK was not used because there is no LLM streaming UI in this
build. The LLM draft node is optional behind an env var and always passes through fact-check.

**Evaluated and deliberately NOT used (with reasons):** Mastra / ElizaOS (overkill, see above);
Helius, Birdeye, Vybe top-holders, Dune (all need API keys this project does not have, and add no
number without one — the CoinGecko-only path is the complete graded path); Raydium / Meteora / DLMM
SDKs (pool math does not change any displayed number in a category market-cap analysis);
Yellowstone gRPC / solana-streamer (need provider credentials, no free tier available here — REST +
cache is the main path); shadcn-ui (a hand-rolled accessible CSS system keeps the build lean and
zero-risk against the deadline); Solana Agent Kit / solana-mcp (agent-transaction tooling — this
analytics product performs no transactions); Anchor/Trident (no onchain program).

## Screenshots

Taken from the running app with real CoinGecko data (snapshot 10 Dec 2026, 14:19 WIB):

1. `screenshots/01-overview.png` — full dashboard: share chart + rotation table.
2. `screenshots/02-weekly-note.png` — weekly note with the fact-check badge.
3. `screenshots/03-sector-detail.png` — sector detail (top-10 coins) + onchain trending pools.

## Demo video

[`video/demo-1080p.mp4`](video/demo-1080p.mp4) — 1080p, 129.7 s (≤3 min), H.264 + AAC voiceover,
burned-in English subtitles. All app footage is real screen recording of the running app
(Playwright video capture); title/outro cards are ffmpeg text cards. Narration script:
[`video/narration.md`](video/narration.md); subtitles: [`video/demo.srt`](video/demo.srt);
shot list: [`video/shots.md`](video/shots.md). Voiceover: Google TTS (edge-tts was blocked by the
VM egress proxy, gTTS hit 429 on the shared IP — direct `translate_tts` requests worked).
Verified with `ffprobe`: 1920×1080, 30 fps, 129.7 s, 5.0 MB, audio RMS −19.4 dB / peak −1.9 dB.

> Note: in the recorded footage the header briefly shows “Live refresh failed — showing snapshot
> price”: during recording the free-tier live call hit its rate limit and the app correctly fell back
> to the labelled snapshot instead of inventing a number. That is the honest error state working
> as designed.

## Demo script

See [DEMO_SCRIPT.md](DEMO_SCRIPT.md) — 3-minute walkthrough (problem → live data → insight → proof).

## Project structure

```
src/
  lib/
    types.ts        Zod schemas for all CoinGecko payloads
    coingecko.ts    Official SDK client + cache + rate-limit layer
    rotation.ts     Share / delta / gainer-loser math (pure functions)
    noteGraph.ts    LangGraph weekly-note pipeline (collect → draft → fact-check → finalize)
    format.ts       Money / percent / date formatting (units always explicit)
  components/
    ShareChart.tsx  Lightweight Charts — sector share over 5 weeks
    DeltaChart.tsx  Lightweight Charts — 1-week share change histogram
  App.tsx           Dashboard (React Query data layer, panels, states)
scripts/
  fetch-data.mjs    Re-fetch the snapshot via the official SDK (12 s gaps, 429 backoff)
e2e/app.spec.ts     Playwright: dashboard loads real data, sector click switches detail
.github/workflows/ci.yml   Biome + Vitest + build + Playwright on every push
```

## CI & security

- GitHub Actions runs `biome check`, `vitest run`, `npm run build` and Playwright E2E on every push.
- No secrets in the repo: `.env` is gitignored, `.env.example` contains no real keys, and the keyless
  path is the default. Verified with `grep -r` for key patterns before push (see BUILD_REPORT.md).
- No wallet connection, no transactions, no real money. Read-only demo.
