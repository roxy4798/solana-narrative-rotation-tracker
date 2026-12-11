import { describe, expect, it } from 'vitest';
import { computeRotation } from './rotation';
import { syntheticSnapshot } from './testFixtures';

describe('computeRotation', () => {
  it('shares sum to ~100 and stats are sorted by share', () => {
    const rot = computeRotation(syntheticSnapshot());
    const sum = rot.stats.reduce((a, s) => a + s.share, 0);
    expect(sum).toBeCloseTo(100, 6);
    expect(rot.stats[0].share).toBeGreaterThanOrEqual(rot.stats[1].share);
    expect(rot.totalMcap).toBe(1800 + 1400);
  });

  it('produces 5 weekly points with shares summing to ~100', () => {
    const rot = computeRotation(syntheticSnapshot());
    expect(rot.weekly).toHaveLength(5);
    for (const w of rot.weekly) {
      const sum = Object.values(w.shares).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(100, 4);
    }
  });

  it('picks a leader and laggard by 1-week share delta', () => {
    const rot = computeRotation(syntheticSnapshot());
    expect(rot.leader).not.toBeNull();
    expect(rot.laggard).not.toBeNull();
    expect(rot.leader?.id).not.toBe(rot.laggard?.id);
    expect(rot.leader).not.toBeNull();
    expect(rot.laggard).not.toBeNull();
  });

  it('computes market-cap-weighted 7d change', () => {
    const rot = computeRotation(syntheticSnapshot());
    const ai = rot.stats.find((s) => s.id === 'ai');
    expect(ai).toBeDefined();
    // (1000*5 + 500*(-2) + 300*8) / 1800 = 6400/1800 ≈ 3.56
    expect(ai?.change7d).toBeCloseTo(3.56, 1);
  });
});
