// CoinGecko client layer: official SDK (@coingecko/coingecko-typescript),
// TanStack-Query-friendly, with an in-memory cache + a minimum gap between
// live calls so the free tier is never hammered.
//
// Auth: keyless by default (public demo API, no key). If the user has a free
// Analyst/demo key, set VITE_COINGECKO_DEMO_API_KEY and the SDK sends the
// x-cg-demo-api-key header instead. No key is ever committed — see .env.example.
import Coingecko from '@coingecko/coingecko-typescript';
import type { Coin } from './types';

const DEMO_KEY = import.meta.env.VITE_COINGECKO_DEMO_API_KEY as
  | string
  | undefined;

// SDK v9.1.0 requires an auth method; keyless use is done by explicitly
// omitting the demo-key header per request (verified live against the API).
const KEYLESS_OPTS = { headers: { 'x-cg-demo-api-key': null } } as const;

let client: Coingecko | null = null;

export function getClient(): Coingecko {
  if (!client) {
    client = new Coingecko({
      environment: 'demo',
      demoAPIKey: DEMO_KEY || null,
      maxRetries: 2,
    });
  }
  return client;
}

export function hasApiKey(): boolean {
  return Boolean(DEMO_KEY);
}

// --- tiny rate-limit + cache layer ---------------------------------------
// Minimum 6 s between live calls; cached results live 10 min.
const MIN_GAP_MS = 6000;
const CACHE_TTL_MS = 10 * 60 * 1000;
let lastCallAt = 0;
const cache = new Map<string, { at: number; value: unknown }>();

async function throttled<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value as T;
  const wait = MIN_GAP_MS - (Date.now() - lastCallAt);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCallAt = Date.now();
  const value = await fn();
  cache.set(key, { at: Date.now(), value });
  return value;
}

function callOpts() {
  return DEMO_KEY ? {} : KEYLESS_OPTS;
}

/** Live SOL price (1 call). Used for the header's live badge. */
export async function fetchLiveSol(): Promise<Coin | null> {
  const res = await throttled('live-sol', () =>
    getClient().coins.markets.get(
      {
        vs_currency: 'usd',
        ids: 'solana',
        price_change_percentage: '24h,7d,30d',
      },
      callOpts() as never,
    ),
  );
  const row = (res as unknown as Coin[])[0];
  return row ?? null;
}

/** Live Solana-ecosystem top coins (1 call). Refreshes the universe panel. */
export async function fetchLiveSolanaUniverse(): Promise<Coin[]> {
  const res = await throttled('live-solana-universe', () =>
    getClient().coins.markets.get(
      {
        vs_currency: 'usd',
        category: 'solana-ecosystem',
        order: 'market_cap_desc',
        per_page: 10,
        page: 1,
        price_change_percentage: '24h,7d,30d',
      },
      callOpts() as never,
    ),
  );
  return res as unknown as Coin[];
}
