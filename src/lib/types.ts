// Runtime validation (Zod) for every CoinGecko payload the app renders.
// Nothing is displayed without passing these schemas first.
import { z } from 'zod';

export const CoinSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  image: z.string().nullable().optional(),
  current_price: z.number().nullable().optional(),
  market_cap: z.number().nullable().optional(),
  total_volume: z.number().nullable().optional(),
  price_change_percentage_24h_in_currency: z.number().nullable().optional(),
  price_change_percentage_7d_in_currency: z.number().nullable().optional(),
  price_change_percentage_30d_in_currency: z.number().nullable().optional(),
  price_change_percentage_24h: z.number().nullable().optional(),
});

export const SectorSchema = z.object({
  id: z.string(),
  label: z.string(),
  color: z.string(),
  coins: z.array(CoinSchema),
});

export const MarketChartSchema = z.object({
  prices: z.array(z.tuple([z.number(), z.number()])),
  market_caps: z.array(z.tuple([z.number(), z.number()])),
  total_volumes: z.array(z.tuple([z.number(), z.number()])),
});

export const TrendingPoolSchema = z.object({
  name: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  h24VolumeUsd: z.string().nullable().optional(),
  h24PriceChange: z.string().nullable().optional(),
  reserveUsd: z.string().nullable().optional(),
});

export const SnapshotSchema = z.object({
  fetchedAt: z.string(),
  fetchedAtWib: z.string(),
  source: z.string(),
  methodology: z.string(),
  sectors: z.array(SectorSchema),
  solanaUniverse: z.array(CoinSchema),
  sol: CoinSchema.nullable(),
  charts: z.record(z.string(), MarketChartSchema),
  trendingPools: z.array(TrendingPoolSchema),
  catTotals: z.record(
    z.string(),
    z.object({
      market_cap: z.number().nullable().optional(),
      market_cap_change_24h: z.number().nullable().optional(),
      volume_24h: z.number().nullable().optional(),
    }),
  ),
});

export type Snapshot = z.infer<typeof SnapshotSchema>;
export type Coin = z.infer<typeof CoinSchema>;
export type Sector = z.infer<typeof SectorSchema>;

/** Parse + validate a snapshot; throws a human-readable error on bad data. */
export function parseSnapshot(raw: unknown): Snapshot {
  const result = SnapshotSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `Snapshot failed validation: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`,
    );
  }
  return result.data;
}
