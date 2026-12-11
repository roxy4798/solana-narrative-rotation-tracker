import type { Snapshot } from './types';

function coin(
  id: string,
  name: string,
  mcap: number,
  chg7d: number,
  price = 10,
) {
  return {
    id,
    symbol: id.slice(0, 3),
    name,
    image: null,
    current_price: price,
    market_cap: mcap,
    total_volume: mcap / 10,
    price_change_percentage_24h_in_currency: 1,
    price_change_percentage_7d_in_currency: chg7d,
    price_change_percentage_30d_in_currency: 5,
  };
}

function chart(base: number) {
  const now = Date.parse('2026-12-10T07:12:57.675Z');
  const day = 86400000;
  const market_caps: Array<[number, number]> = [];
  for (let d = 30; d >= 0; d--)
    market_caps.push([now - d * day, base * (1 + (30 - d) * 0.01)]);
  return {
    prices: market_caps.map(([t, v]) => [t, v / 1e6] as [number, number]),
    market_caps,
    total_volumes: market_caps,
  };
}

export function syntheticSnapshot(): Snapshot {
  return {
    fetchedAt: '2026-12-10T07:12:57.675Z',
    fetchedAtWib: '10 Dec 2026, 14:12 WIB',
    source: 'test',
    methodology: 'test',
    sectors: [
      {
        id: 'ai',
        label: 'AI',
        color: '#14F195',
        coins: [
          coin('near', 'NEAR', 1000, 5),
          coin('tao', 'TAO', 500, -2),
          coin('rndr', 'RNDR', 300, 8),
        ],
      },
      {
        id: 'meme',
        label: 'Meme',
        color: '#9945FF',
        coins: [
          coin('bonk', 'BONK', 800, -4),
          coin('wif', 'WIF', 400, 10),
          coin('pepe', 'PEPE', 200, 1),
        ],
      },
    ],
    solanaUniverse: [coin('solana', 'Solana', 50000, 2, 60.88)],
    sol: coin('solana', 'Solana', 50000, 2, 60.88),
    charts: {
      near: chart(1000),
      tao: chart(500),
      rndr: chart(300),
      bonk: chart(800),
      wif: chart(400),
      pepe: chart(200),
    },
    trendingPools: [],
    catTotals: {},
  };
}
