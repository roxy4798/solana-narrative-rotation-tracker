// Fetches real CoinGecko data with the OFFICIAL TypeScript SDK
// (@coingecko/coingecko-typescript, verified v9.1.0) and writes
// public/data/snapshot.json with a fetch timestamp.
// Run: node scripts/fetch-data.mjs
// Auth: keyless demo environment by default (https://api.coingecko.com/api/v3).
// Optional: COINGECKO_DEMO_API_KEY env var (header x-cg-demo-api-key) raises the limit.
// NOTE (CoinGecko skill): keyless clients cannot call /onchain on api.coingecko.com
// (401), so Solana trending pools come from the public GeckoTerminal API
// https://api.geckoterminal.com/api/v2 — same data, no key — as the skill prescribes.

import { mkdirSync, writeFileSync } from 'node:fs';
import Coingecko from '@coingecko/coingecko-typescript';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const client = new Coingecko({
  environment: 'demo', // free public API base URL
  demoAPIKey: process.env.COINGECKO_DEMO_API_KEY || null,
  maxRetries: 2,
});

const SECTORS = [
  { id: 'solana-meme-coins', label: 'Solana Meme', color: '#9945FF' },
  { id: 'artificial-intelligence', label: 'AI', color: '#14F195' },
  { id: 'depin', label: 'DePIN', color: '#00C2FF' },
  { id: 'decentralized-finance-defi', label: 'DeFi', color: '#FFB800' },
  { id: 'real-world-assets-rwa', label: 'RWA', color: '#FF5C5C' },
  { id: 'gaming', label: 'Gaming', color: '#FF7AD9' },
  { id: 'payment-solutions', label: 'Payments', color: '#7C6CFF' },
];

// SDK v9.1.0 requires an auth method, but keyless use is supported by
// explicitly omitting the demo-key header per request (verified live:
// client.simple.price.get returns real data with this option).
const KEYLESS = { headers: { 'x-cg-demo-api-key': null } };

// Wrapper: retry on 429 with backoff, then a polite pause between calls
// (free tier is heavily rate-limited per IP).
async function call(label, fn) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    try {
      const out = await fn();
      await sleep(12000);
      return out;
    } catch (e) {
      const status = e?.status || e?.cause?.status;
      if ((status === 429 || /429/.test(String(e?.message))) && attempt < 6) {
        const wait = 30000 + attempt * 10000;
        console.log(
          `429 on ${label}, waiting ${wait / 1000}s (attempt ${attempt})`,
        );
        await sleep(wait);
        continue;
      }
      throw e;
    }
  }
}

async function main() {
  const fetchedAt = new Date().toISOString();
  console.log('fetch started', fetchedAt);

  // 1. Solana ecosystem universe (top 50 by market cap)
  // SDK: client.coins.markets.get()  ==  GET /coins/markets
  const solanaUniverse = await call('solana-universe', () =>
    client.coins.markets.get(
      {
        vs_currency: 'usd',
        category: 'solana-ecosystem',
        order: 'market_cap_desc',
        per_page: 50,
        page: 1,
        price_change_percentage: '24h,7d,30d',
      },
      KEYLESS,
    ),
  );
  console.log('solana universe:', solanaUniverse.length, 'coins');

  // 2. Per-sector top 10 coins
  const sectors = [];
  for (const s of SECTORS) {
    const coins = await call(`sector:${s.id}`, () =>
      client.coins.markets.get(
        {
          vs_currency: 'usd',
          category: s.id,
          order: 'market_cap_desc',
          per_page: 10,
          page: 1,
          price_change_percentage: '24h,7d,30d',
        },
        KEYLESS,
      ),
    );
    sectors.push({ ...s, coins });
    console.log(s.id, ':', coins.length, 'coins, top =', coins[0]?.name);
  }

  // 3. SOL itself (context panel)
  const sol = await call('sol', () =>
    client.coins.markets.get(
      {
        vs_currency: 'usd',
        ids: 'solana',
        price_change_percentage: '24h,7d,30d',
      },
      KEYLESS,
    ),
  );
  console.log('SOL price:', sol[0]?.current_price);

  // 4. Weekly series: market_chart (30d) for the top-3 coin of each sector (deduped)
  // SDK: client.coins.marketChart.get(id, ...)  ==  GET /coins/{id}/market_chart
  const repIds = [
    ...new Set(sectors.flatMap((s) => s.coins.slice(0, 3).map((c) => c.id))),
  ];
  console.log('representative coins for weekly series:', repIds.join(', '));
  const charts = {};
  for (const id of repIds) {
    charts[id] = await call(`chart:${id}`, () =>
      client.coins.marketChart.get(
        id,
        { vs_currency: 'usd', days: 30, interval: 'daily' },
        KEYLESS,
      ),
    );
    console.log('chart', id, charts[id].market_caps.length, 'points');
  }

  // 5. Solana onchain trending pools via public GeckoTerminal API (no key).
  // Per the CoinGecko skill, keyless /onchain calls on api.coingecko.com return 401,
  // so the same endpoint is called on api.geckoterminal.com/api/v2 instead.
  let trendingPools = [];
  try {
    const res = await fetch(
      'https://api.geckoterminal.com/api/v2/networks/solana/trending_pools?include=base_token,quote_token&page=1',
      { headers: { accept: 'application/json' } },
    );
    if (!res.ok) throw new Error(`GeckoTerminal HTTP ${res.status}`);
    const tp = await res.json();
    trendingPools = (tp.data || []).slice(0, 10).map((p) => ({
      name: p.attributes?.name,
      address: p.attributes?.address,
      h24VolumeUsd: p.attributes?.volume_usd?.h24,
      h24PriceChange: p.attributes?.price_change_percentage?.h24,
      reserveUsd: p.attributes?.reserve_in_usd,
    }));
    console.log('trending pools:', trendingPools.length);
  } catch (e) {
    console.warn('trending pools failed (non-fatal):', e.message);
  }

  // 6. Category totals (cross-check; note: solana-ecosystem market_cap is null here)
  // SDK: client.coins.categories.get()  ==  GET /coins/categories
  const categories = await call('categories', () =>
    client.coins.categories.get(undefined, KEYLESS),
  );
  const catTotals = {};
  for (const s of SECTORS) {
    const c = categories.find((x) => x.id === s.id);
    if (c) {
      catTotals[s.id] = {
        market_cap: c.market_cap,
        market_cap_change_24h: c.market_cap_change_24h,
        volume_24h: c.volume_24h,
      };
    }
  }

  const snapshot = {
    fetchedAt,
    fetchedAtWib: `${new Date().toLocaleString('en-GB', { timeZone: 'Asia/Jakarta' })} WIB`,
    source:
      'CoinGecko public API v3 (free, no key) via official SDK @coingecko/coingecko-typescript; trending pools via GeckoTerminal public API',
    methodology:
      'Sector market cap = sum of the top-10 coins in each CoinGecko category (GET /coins/markets?category=...). ' +
      'Weekly series = sum of the top-3 coins per sector, sampled from 30-day daily market-cap history ' +
      '(GET /coins/{id}/market_chart?days=30). Shares are computed within the 7 tracked sectors only. ' +
      'CoinGecko reports market_cap=null for the solana-ecosystem category, so the Solana universe is measured ' +
      'directly from /coins/markets?category=solana-ecosystem instead.',
    sectors,
    solanaUniverse,
    sol: sol[0] || null,
    charts,
    trendingPools,
    catTotals,
  };

  mkdirSync('public/data', { recursive: true });
  writeFileSync('public/data/snapshot.json', JSON.stringify(snapshot, null, 2));
  console.log('wrote public/data/snapshot.json');
}

main().catch((e) => {
  console.error('FETCH FAILED:', e);
  process.exit(1);
});
