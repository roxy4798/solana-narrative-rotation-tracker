import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildFacts,
  draftNote,
  factCheckNote,
  generateWeeklyNote,
} from './noteGraph';
import { computeRotation } from './rotation';
import { syntheticSnapshot } from './testFixtures';
import { parseSnapshot } from './types';

describe('parseSnapshot (real fetched data)', () => {
  it('validates the real CoinGecko snapshot from scripts/fetch-data.mjs', () => {
    const raw = JSON.parse(
      readFileSync(join(__dirname, '../../public/data/snapshot.json'), 'utf-8'),
    );
    const snap = parseSnapshot(raw);
    expect(snap.sectors).toHaveLength(7);
    expect(snap.solanaUniverse.length).toBeGreaterThan(0);
    expect(snap.sol?.current_price).toBeGreaterThan(0);
    expect(Object.keys(snap.charts).length).toBeGreaterThan(0);
  });
});

describe('weekly note pipeline (LangGraph)', () => {
  it('generates a note whose fact-check passes on synthetic data', async () => {
    const snap = syntheticSnapshot();
    const note = await generateWeeklyNote(snap);
    expect(note.headline.length).toBeGreaterThan(10);
    expect(note.paragraphs.length).toBeGreaterThanOrEqual(3);
    expect(note.check.passed).toBe(true);
    expect(note.check.checked).toBeGreaterThan(0);
    expect(note.check.failed).toEqual([]);
    expect(note.pipeline).toContain('fact-check (numbers vs source data)');
  });

  it('generates a fact-checked note on the REAL snapshot', async () => {
    const raw = JSON.parse(
      readFileSync(join(__dirname, '../../public/data/snapshot.json'), 'utf-8'),
    );
    const snap = parseSnapshot(raw);
    const note = await generateWeeklyNote(snap);
    expect(note.check.passed).toBe(true);
    expect(note.check.failed).toEqual([]);
  });

  it('fact-check rejects a tampered number', () => {
    const snap = syntheticSnapshot();
    const rot = computeRotation(snap);
    const facts = buildFacts(snap, rot);
    const draft = draftNote(snap, rot, facts);
    const tampered = {
      ...draft,
      paragraphs: [
        ...draft.paragraphs,
        'AI sector is now worth $999.99B, up +123.4% today.',
      ],
    };
    const check = factCheckNote(tampered, facts);
    expect(check.passed).toBe(false);
    expect(check.failed.length).toBeGreaterThan(0);
  });
});
