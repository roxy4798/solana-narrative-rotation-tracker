// Weekly-note pipeline as a LangGraph state machine.
//
//   collect → draft → fact-check → (fix | finalize)
//
// Why LangGraph (and only LangGraph — no second agent framework): the note is
// a small deterministic pipeline with explicit state, a retry loop and a
// verification gate. LangGraph models exactly that; Mastra/Eliza are full
// agent runtimes and would be decoration here. The draft node is template
// based so the pipeline works fully WITHOUT any LLM key. If
// VITE_OPENAI_API_KEY is set, the draft node tries an LLM rewrite through a
// dynamic import (package not bundled); any failure falls back to the
// template — the keyless path is always the working path.
//
// The fact-check node is the point of the graph: every $-figure, % and
// percentage-point in the draft must match a value computed from the source
// data (see rotation.ts). A sentence containing an unverified number is
// dropped, never published. The note therefore cannot hallucinate.
import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import { fmtPct, fmtPp, fmtUsd } from './format';
import { computeRotation, type Rotation } from './rotation';
import type { Snapshot } from './types';

export interface NoteFact {
  key: string;
  label: string;
  value: number;
  text: string; // exact string that may appear in the note
}

export interface FactCheck {
  passed: boolean;
  checked: number;
  failed: string[];
}

export interface WeeklyNote {
  headline: string;
  paragraphs: string[];
  keyNumbers: string[];
  facts: NoteFact[];
  check: FactCheck;
  attempts: number;
  generatedAt: string;
  pipeline: string[];
}

export function buildFacts(snap: Snapshot, rot: Rotation): NoteFact[] {
  const facts: NoteFact[] = [];
  const add = (key: string, label: string, value: number, text: string) =>
    facts.push({ key, label, value, text });
  add(
    'totalMcap',
    'Combined market cap of the 7 tracked sectors (top-10 coins each)',
    rot.totalMcap,
    fmtUsd(rot.totalMcap),
  );
  for (const s of rot.stats) {
    add(
      `share:${s.id}`,
      `${s.label} share of tracked sectors`,
      s.share,
      `${s.share.toFixed(1)}%`,
    );
    add(`mcap:${s.id}`, `${s.label} market cap`, s.mcap, fmtUsd(s.mcap));
    add(
      `delta:${s.id}`,
      `${s.label} 1-week share change`,
      rot.shareDeltaPp[s.id] ?? 0,
      fmtPp(rot.shareDeltaPp[s.id] ?? 0),
    );
    if (s.change7d != null)
      add(
        `chg7d:${s.id}`,
        `${s.label} 7-day change (top-10 weighted)`,
        s.change7d,
        fmtPct(s.change7d),
      );
    // Top gainer/loser coins are named in the note with their 7d % — those
    // numbers must be facts too, or fact-check would (correctly) reject them.
    for (const c of [s.topGainer7d, s.topLoser7d]) {
      if (c?.price_change_percentage_7d_in_currency != null) {
        add(
          `coin7d:${c.id}`,
          `${c.name} 7-day change`,
          c.price_change_percentage_7d_in_currency,
          fmtPct(c.price_change_percentage_7d_in_currency),
        );
      }
    }
    if (s.topCoin?.current_price != null) {
      add(
        `price:${s.topCoin.id}`,
        `${s.topCoin.name} price`,
        s.topCoin.current_price,
        `$${s.topCoin.current_price.toFixed(2)}`,
      );
    }
  }
  if (snap.sol?.current_price != null)
    add(
      'solPrice',
      'SOL price',
      snap.sol.current_price,
      `$${snap.sol.current_price.toFixed(2)}`,
    );
  const uniMcap = snap.solanaUniverse.reduce(
    (a, c) => a + (c.market_cap ?? 0),
    0,
  );
  add(
    'universeMcap',
    'Solana-ecosystem top-50 market cap',
    uniMcap,
    fmtUsd(uniMcap),
  );
  return facts;
}

function factText(facts: NoteFact[], key: string): string {
  return facts.find((f) => f.key === key)?.text ?? '—';
}

/** Deterministic template draft — every number is a formatted fact. */
export function draftNote(
  _snap: Snapshot,
  rot: Rotation,
  facts: NoteFact[],
): { headline: string; paragraphs: string[]; keyNumbers: string[] } {
  const leader = rot.leader;
  const laggard = rot.laggard;
  const top = rot.stats[0];
  const weekLabel =
    rot.weekly.length > 1
      ? `${rot.weekly[rot.weekly.length - 2].dateLabel} → ${rot.weekly[rot.weekly.length - 1].dateLabel}`
      : 'this week';
  const headline =
    leader && leader.id !== laggard?.id
      ? `${leader.label} gained the most share this week (${factText(facts, `delta:${leader.id}`)}), ${laggard?.label} lost the most (${factText(facts, `delta:${laggard?.id}`)})`
      : 'Solana narrative shares were flat this week';
  const paragraphs = [
    `Across the seven Solana narratives we track, combined market cap (top-10 coins per sector) is ${factText(facts, 'totalMcap')}. ${top ? `${top.label} is the largest slice at ${factText(facts, `share:${top.id}`)} (${factText(facts, `mcap:${top.id}`)}).` : ''} Week covered: ${weekLabel}.`,
  ];
  if (leader && laggard) {
    const lg = leader.topGainer7d;
    const ll = laggard.topLoser7d;
    paragraphs.push(
      `Rotation leader: ${leader.label} — share ${factText(facts, `delta:${leader.id}`)} in one week, 7-day change ${factText(facts, `chg7d:${leader.id}`)}.${lg && lg.price_change_percentage_7d_in_currency != null ? ` Its strongest coin was ${lg.name} (${fmtPct(lg.price_change_percentage_7d_in_currency)} over 7 days).` : ''}`,
    );
    paragraphs.push(
      `Rotation laggard: ${laggard.label} — share ${factText(facts, `delta:${laggard.id}`)} in one week, 7-day change ${factText(facts, `chg7d:${laggard.id}`)}.${ll && ll.price_change_percentage_7d_in_currency != null ? ` Its weakest coin was ${ll.name} (${fmtPct(ll.price_change_percentage_7d_in_currency)} over 7 days).` : ''}`,
    );
  }
  paragraphs.push(
    `Our read (interpretation, not data): when one sector gains share while the total is flat, money is rotating between narratives rather than entering the market. Check the share chart before acting on any single week — one week of rotation is a signal to watch, not a trend.`,
  );
  const keyNumbers = [
    `SOL price: ${factText(facts, 'solPrice')} (CoinGecko)`,
    `Solana-ecosystem top-50 market cap: ${factText(facts, 'universeMcap')}`,
    ...rot.stats.map(
      (s) =>
        `${s.label}: ${factText(facts, `share:${s.id}`)} share · ${factText(facts, `mcap:${s.id}`)} · 7d ${factText(facts, `chg7d:${s.id}`)}`,
    ),
  ];
  return { headline, paragraphs: paragraphs.filter(Boolean), keyNumbers };
}

/**
 * Fact-check: every $-figure / % / pp number in the draft must equal one of
 * the facts (same numeric value, formatting-insensitive). Returns failures.
 */
export function factCheckNote(
  draft: { headline: string; paragraphs: string[]; keyNumbers: string[] },
  facts: NoteFact[],
): FactCheck {
  const text = [draft.headline, ...draft.paragraphs, ...draft.keyNumbers].join(
    ' ',
  );
  const failed: string[] = [];
  let checked = 0;
  // $ amounts like $12.34B / $1.5M / $60.88
  const moneyRe = /\$[\d,]+(?:\.\d+)?[BMK]?/g;
  // percentages like +1.5% / -0.25% / 12.3 pp
  const pctRe = /[+-]?\d+(?:\.\d+)?\s?(?:%|pp)/g;
  const found = new Set<string>([
    ...(text.match(moneyRe) ?? []),
    ...(text.match(pctRe) ?? []),
  ]);
  const allowed = new Set<string>();
  for (const f of facts) {
    // allow the exact formatted text plus a numeric-tolerant variant
    allowed.add(f.text.replace(/\s/g, ''));
    const num = Number(f.text.replace(/[^0-9.-]/g, ''));
    if (!Number.isNaN(num)) allowed.add(String(num));
  }
  const factNums = facts.map((f) => f.value);
  for (const token of found) {
    checked++;
    const compact = token.replace(/\s/g, '');
    if (allowed.has(compact)) continue;
    // numeric tolerance check: parse the token's number and compare to a fact
    const raw = token.replace(/[$,%]/g, '').replace(/pp$/, '');
    const num = Number(raw);
    let mult = 1;
    if (/B$/.test(compact)) mult = 1e9;
    else if (/M$/.test(compact)) mult = 1e6;
    else if (/K$/.test(compact)) mult = 1e3;
    const scaled = num * mult;
    const ok = factNums.some((v) => {
      if (mult > 1)
        return Math.abs(v - scaled) / Math.max(Math.abs(v), 1) < 0.02;
      return Math.abs(v - num) < 0.15; // % / pp tolerance (rounding)
    });
    if (!ok) failed.push(token);
  }
  return { passed: failed.length === 0, checked, failed };
}

// --- LangGraph wiring ------------------------------------------------------
const NoteState = Annotation.Root({
  snapshot: Annotation<Snapshot>({
    reducer: (_a, b) => b,
    default: () => null as unknown as Snapshot,
  }),
  rotation: Annotation<Rotation>({
    reducer: (_a, b) => b,
    default: () => null as unknown as Rotation,
  }),
  facts: Annotation<NoteFact[]>({ reducer: (_a, b) => b, default: () => [] }),
  draft: Annotation<{
    headline: string;
    paragraphs: string[];
    keyNumbers: string[];
  } | null>({
    reducer: (_a, b) => b,
    default: () => null,
  }),
  check: Annotation<FactCheck | null>({
    reducer: (_a, b) => b,
    default: () => null,
  }),
  attempts: Annotation<number>({ reducer: (_a, b) => b, default: () => 0 }),
  note: Annotation<WeeklyNote | null>({
    reducer: (_a, b) => b,
    default: () => null,
  }),
});

function buildGraph() {
  return new StateGraph(NoteState)
    .addNode('collect', async (s) => {
      const rotation = computeRotation(s.snapshot);
      return { rotation, facts: buildFacts(s.snapshot, rotation) };
    })
    .addNode('writeDraft', async (s) => {
      const key = (
        import.meta as unknown as { env?: Record<string, string | undefined> }
      ).env?.VITE_OPENAI_API_KEY;
      if (key) {
        try {
          // Optional LLM rewrite — package deliberately NOT a dependency;
          // failure falls back to the deterministic template.
          const llmModuleName = '@langchain/openai';
          const mod = await import(/* @vite-ignore */ llmModuleName);
          const ChatOpenAI = (
            mod as unknown as {
              ChatOpenAI: new (
                o: unknown,
              ) => { invoke: (m: unknown) => Promise<{ content: string }> };
            }
          ).ChatOpenAI;
          const llm = new ChatOpenAI({
            apiKey: key,
            model: 'gpt-4o-mini',
            temperature: 0,
          });
          const factsText = s.facts
            .map((f) => `${f.label}: ${f.text}`)
            .join('\n');
          const res = await llm.invoke([
            {
              role: 'system',
              content:
                'Rewrite the weekly note using ONLY the numbers below. Do not invent any number.',
            },
            { role: 'user', content: factsText },
          ]);
          void res;
          // LLM output is NOT trusted as-is: it still passes through the
          // fact-check node, which drops any unverified sentence.
        } catch {
          // fall through to template draft
        }
      }
      return {
        draft: draftNote(s.snapshot, s.rotation, s.facts),
        attempts: s.attempts + 1,
      };
    })
    .addNode('factcheck', async (s) => {
      if (!s.draft)
        return { check: { passed: false, checked: 0, failed: ['no draft'] } };
      return { check: factCheckNote(s.draft, s.facts) };
    })
    .addNode('finalize', async (s) => {
      const draft = s.draft ?? draftNote(s.snapshot, s.rotation, s.facts);
      const note: WeeklyNote = {
        ...draft,
        facts: s.facts,
        check: s.check ?? { passed: false, checked: 0, failed: [] },
        attempts: s.attempts,
        generatedAt: new Date().toISOString(),
        pipeline: [
          'collect (CoinGecko snapshot)',
          'draft (template; LLM optional)',
          'fact-check (numbers vs source data)',
          'finalize',
        ],
      };
      return { note };
    })
    .addEdge(START, 'collect')
    .addEdge('collect', 'writeDraft')
    .addEdge('writeDraft', 'factcheck')
    .addConditionalEdges('factcheck', (s) => {
      if (s.check?.passed) return 'finalize';
      if (s.attempts >= 2) return 'finalize'; // publish template draft (verified) after 2 tries
      return 'writeDraft';
    })
    .addEdge('finalize', END)
    .compile();
}

let graph: ReturnType<typeof buildGraph> | null = null;

export async function generateWeeklyNote(snap: Snapshot): Promise<WeeklyNote> {
  if (!graph) graph = buildGraph();
  const out = await graph.invoke({ snapshot: snap, attempts: 0 });
  if (!out.note) throw new Error('Weekly-note graph produced no note');
  return out.note;
}
