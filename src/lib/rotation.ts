// Rotation math — pure functions over a validated Snapshot. Every number the
// weekly note or the tables show is computed here, from CoinGecko data only.

import { fmtDayLabel, isoDay } from './format';
import type { Coin, Sector, Snapshot } from './types';

export interface SectorStats {
  id: string;
  label: string;
  color: string;
  mcap: number; // USD, sum of top-10 coins in the category
  volume24h: number;
  share: number; // % of the 7 tracked sectors' combined market cap
  change7d: number | null; // market-cap-weighted mean of top-10 coins' 7d %
  change30d: number | null;
  topCoin: Coin | null;
  topGainer7d: Coin | null;
  topLoser7d: Coin | null;
  coinCount: number;
}

export interface WeeklyPoint {
  dateLabel: string;
  isoDay: string;
  totalMcap: number;
  shares: Record<string, number>; // sectorId -> share %
  mcaps: Record<string, number>;
}

export interface Rotation {
  stats: SectorStats[];
  totalMcap: number;
  weekly: WeeklyPoint[];
  /** share change in percentage points, latest week vs the week before */
  shareDeltaPp: Record<string, number>;
  leader: SectorStats | null; // biggest 1-week share gainer
  laggard: SectorStats | null; // biggest 1-week share loser
}

function weightedChange(
  coins: Coin[],
  field:
    | 'price_change_percentage_7d_in_currency'
    | 'price_change_percentage_30d_in_currency',
): number | null {
  let wSum = 0;
  let vSum = 0;
  for (const c of coins) {
    const v = c[field];
    const w = c.market_cap ?? 0;
    if (v != null && w > 0) {
      wSum += v * w;
      vSum += w;
    }
  }
  return vSum > 0 ? wSum / vSum : null;
}

function extreme7d(coins: Coin[], dir: 1 | -1): Coin | null {
  let best: Coin | null = null;
  for (const c of coins) {
    const v = c.price_change_percentage_7d_in_currency;
    if (v == null) continue;
    if (
      !best ||
      dir * v > dir * (best.price_change_percentage_7d_in_currency ?? 0)
    )
      best = c;
  }
  return best;
}

/** Nearest market-cap sample to a target timestamp (within 36h), else null. */
function nearestMcap(
  points: Array<readonly [number, number]>,
  targetMs: number,
): number | null {
  let best: number | null = null;
  let bestDiff = Infinity;
  for (const [ts, v] of points) {
    const d = Math.abs(ts - targetMs);
    if (d < bestDiff) {
      bestDiff = d;
      best = v;
    }
  }
  return bestDiff <= 36 * 3600 * 1000 ? best : null;
}

export function computeRotation(snap: Snapshot): Rotation {
  const stats: SectorStats[] = snap.sectors.map((s: Sector) => {
    const mcap = s.coins.reduce((a, c) => a + (c.market_cap ?? 0), 0);
    const volume24h = s.coins.reduce((a, c) => a + (c.total_volume ?? 0), 0);
    return {
      id: s.id,
      label: s.label,
      color: s.color,
      mcap,
      volume24h,
      share: 0, // filled below
      change7d: weightedChange(
        s.coins,
        'price_change_percentage_7d_in_currency',
      ),
      change30d: weightedChange(
        s.coins,
        'price_change_percentage_30d_in_currency',
      ),
      topCoin: s.coins[0] ?? null,
      topGainer7d: extreme7d(s.coins, 1),
      topLoser7d: extreme7d(s.coins, -1),
      coinCount: s.coins.length,
    };
  });
  const totalMcap = stats.reduce((a, s) => a + s.mcap, 0);
  for (const s of stats)
    s.share = totalMcap > 0 ? (s.mcap / totalMcap) * 100 : 0;

  // Weekly series: sum of top-3 coins' market caps per sector, sampled weekly.
  const now = Date.parse(snap.fetchedAt);
  const weekMs = 7 * 24 * 3600 * 1000;
  const weekly: WeeklyPoint[] = [];
  for (let w = 4; w >= 0; w--) {
    const target = now - w * weekMs;
    const mcaps: Record<string, number> = {};
    let total = 0;
    for (const s of snap.sectors) {
      let sum = 0;
      let found = 0;
      for (const c of s.coins.slice(0, 3)) {
        const chart = snap.charts[c.id];
        if (!chart) continue;
        const v = nearestMcap(chart.market_caps, target);
        if (v != null) {
          sum += v;
          found++;
        }
      }
      // Only count the sector at this week if at least 2 of its top-3 have data.
      mcaps[s.id] = found >= 2 ? sum : 0;
      total += mcaps[s.id];
    }
    const shares: Record<string, number> = {};
    for (const s of snap.sectors)
      shares[s.id] = total > 0 ? (mcaps[s.id] / total) * 100 : 0;
    weekly.push({
      dateLabel: fmtDayLabel(target),
      isoDay: isoDay(target),
      totalMcap: total,
      shares,
      mcaps,
    });
  }

  const shareDeltaPp: Record<string, number> = {};
  const last = weekly[weekly.length - 1];
  const prev = weekly[weekly.length - 2];
  for (const s of snap.sectors) {
    shareDeltaPp[s.id] = (last?.shares[s.id] ?? 0) - (prev?.shares[s.id] ?? 0);
  }
  const sorted = [...stats].sort(
    (a, b) => (shareDeltaPp[b.id] ?? 0) - (shareDeltaPp[a.id] ?? 0),
  );
  return {
    stats: [...stats].sort((a, b) => b.share - a.share),
    totalMcap,
    weekly,
    shareDeltaPp,
    leader: sorted[0] ?? null,
    laggard: sorted[sorted.length - 1] ?? null,
  };
}
