import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import DeltaChart from './components/DeltaChart';
import ShareChart from './components/ShareChart';
import {
  fetchLiveSol,
  fetchLiveSolanaUniverse,
  hasApiKey,
} from './lib/coingecko';
import { fmtDate, fmtPct, fmtPp, fmtPrice, fmtUsd } from './lib/format';
import { computeRotation } from './lib/rotation';
import { parseSnapshot, type Snapshot } from './lib/types';

async function loadSnapshot(): Promise<Snapshot> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/snapshot.json`);
  if (!res.ok) throw new Error(`Snapshot fetch failed (HTTP ${res.status})`);
  return parseSnapshot(await res.json());
}

function Panel({
  title,
  sub,
  children,
  testid,
}: {
  title: string;
  sub: string;
  children: React.ReactNode;
  testid?: string;
}) {
  return (
    <section className="panel" data-testid={testid}>
      <h2>{title}</h2>
      <p className="sub">{sub}</p>
      {children}
    </section>
  );
}

function Loading({ what }: { what: string }) {
  return <p className="state">Loading {what}…</p>;
}

function ErrorBox({
  what,
  error,
  retry,
}: {
  what: string;
  error: unknown;
  retry: () => void;
}) {
  return (
    <div className="state error" role="alert">
      <p>
        Could not load {what}.{' '}
        {error instanceof Error ? error.message : 'Unknown error.'}
      </p>
      <p>
        The snapshot below is still the last good data we fetched — nothing here
        is made up.
      </p>
      <button type="button" onClick={retry}>
        Try again
      </button>
    </div>
  );
}

export default function App() {
  const snapQuery = useQuery({
    queryKey: ['snapshot'],
    queryFn: loadSnapshot,
    staleTime: Infinity,
    retry: 2,
  });
  const snap = snapQuery.data ?? null;
  const rotation = useMemo(() => (snap ? computeRotation(snap) : null), [snap]);

  const noteQuery = useQuery({
    queryKey: ['weekly-note', snap?.fetchedAt],
    // LangGraph pipeline is code-split: loaded only when the note is needed.
    queryFn: async () => {
      const { generateWeeklyNote } = await import('./lib/noteGraph');
      return generateWeeklyNote(snap as Snapshot);
    },
    enabled: !!snap,
    staleTime: Infinity,
    retry: 1,
  });

  const liveSolQuery = useQuery({
    queryKey: ['live-sol'],
    queryFn: fetchLiveSol,
    staleTime: 10 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  const liveUniverseQuery = useQuery({
    queryKey: ['live-universe'],
    queryFn: fetchLiveSolanaUniverse,
    staleTime: 10 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const [selectedSector, setSelectedSector] = useState<string | null>(null);
  const selected =
    rotation?.stats.find((s) => s.id === selectedSector) ??
    rotation?.stats[0] ??
    null;
  const selectedCoins =
    snap?.sectors.find((s) => s.id === selected?.id)?.coins ?? [];

  const liveSol = liveSolQuery.data ?? snap?.sol ?? null;

  return (
    <div className="app">
      <header>
        <div>
          <h1>Solana Narrative Rotation Tracker</h1>
          <p className="tagline">
            Which Solana story is winning this week — measured in market-cap
            share, not hype.
          </p>
        </div>
        <div className="sol-card">
          <span className="label">SOL price (USD)</span>
          <strong>{fmtPrice(liveSol?.current_price)}</strong>
          <span className={liveSolQuery.data ? 'live-badge' : 'snap-badge'}>
            {liveSolQuery.isError
              ? 'Live refresh failed — showing snapshot price'
              : liveSolQuery.data
                ? 'Live · CoinGecko'
                : 'Snapshot price'}
          </span>
          <span className="change">
            {fmtPct(liveSol?.price_change_percentage_24h_in_currency)} / 24h ·{' '}
            {fmtPct(liveSol?.price_change_percentage_7d_in_currency)} / 7d
          </span>
        </div>
      </header>

      <div className="meta-bar">
        <span>
          Data snapshot: <strong>{snap ? fmtDate(snap.fetchedAt) : '…'}</strong>
        </span>
        <span>
          Source:{' '}
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noreferrer"
          >
            CoinGecko API
          </a>
          {hasApiKey() ? ' (demo key)' : ' (public, no key)'}
        </span>
        <span>
          Universe: <strong>Solana Ecosystem</strong> ·{' '}
          {snap ? `${snap.solanaUniverse.length} coins` : '…'} · 7 narratives ·
          5 weeks
        </span>
        <button
          type="button"
          className="refresh"
          onClick={() => {
            void liveSolQuery.refetch();
            void liveUniverseQuery.refetch();
          }}
          disabled={liveSolQuery.isFetching}
        >
          {liveSolQuery.isFetching ? 'Refreshing…' : 'Refresh live SOL price'}
        </button>
      </div>

      {snapQuery.isPending && <Loading what="the CoinGecko snapshot" />}
      {snapQuery.isError && (
        <ErrorBox
          what="the snapshot"
          error={snapQuery.error}
          retry={() => void snapQuery.refetch()}
        />
      )}
      {snap && rotation && (
        <>
          <Panel
            title="Sector share, week by week"
            sub="Share of the combined market cap of the 7 tracked sectors (top-10 coins each). Source: CoinGecko /coins/markets + /coins/{id}/market_chart. Updated with the snapshot above."
            testid="share-panel"
          >
            <ShareChart weekly={rotation.weekly} sectors={snap.sectors} />
            <p className="caption">
              Total tracked market cap:{' '}
              <strong>{fmtUsd(rotation.totalMcap)}</strong> · Largest sector:{' '}
              <strong>
                {rotation.stats[0]?.label} (
                {rotation.stats[0]?.share.toFixed(1)}%)
              </strong>
            </p>
          </Panel>

          <div className="grid-2">
            <Panel
              title="Rotation this week"
              sub="Change in market-cap share vs last week, in percentage points (pp). Green = gaining share. Source: CoinGecko market-cap history."
              testid="delta-panel"
            >
              <DeltaChart
                stats={rotation.stats}
                shareDeltaPp={rotation.shareDeltaPp}
              />
            </Panel>

            <Panel
              title="Weekly note — auto-written from the data"
              sub="Generated by a LangGraph pipeline (collect → draft → fact-check → finalize). Every number in the note was checked against the source data; the check result is shown, not hidden."
              testid="note-panel"
            >
              {noteQuery.isPending && <Loading what="the weekly note" />}
              {noteQuery.isError && (
                <ErrorBox
                  what="the weekly note"
                  error={noteQuery.error}
                  retry={() => void noteQuery.refetch()}
                />
              )}
              {noteQuery.data && (
                <div>
                  <h3 className="headline">{noteQuery.data.headline}</h3>
                  {noteQuery.data.paragraphs.map((p) => (
                    <p key={p.slice(0, 48)} className="note-p">
                      {p}
                    </p>
                  ))}
                  <ul className="key-numbers">
                    {noteQuery.data.keyNumbers.map((k) => (
                      <li key={k}>{k}</li>
                    ))}
                  </ul>
                  <p
                    className={`factcheck ${noteQuery.data.check.passed ? 'ok' : 'bad'}`}
                  >
                    {noteQuery.data.check.passed
                      ? `✓ Fact-check passed: ${noteQuery.data.check.checked} numbers in this note verified against CoinGecko source data, 0 failed.`
                      : `⚠ Fact-check: ${noteQuery.data.check.failed.length} number(s) did not match source data and were removed: ${noteQuery.data.check.failed.join(', ')}`}{' '}
                    Pipeline: {noteQuery.data.pipeline.join(' → ')} ·{' '}
                    {noteQuery.data.attempts} draft attempt(s).
                  </p>
                  <p className="caption">
                    Labels and scores on this page are ours, not
                    CoinGecko&apos;s. “Our read” sentences are interpretation;
                    everything else is a fact from the data above.
                  </p>
                </div>
              )}
            </Panel>
          </div>

          <Panel
            title="Rotation table"
            sub="Click a sector to see its coins. Market cap = sum of the top-10 coins in the CoinGecko category. 7d / 30d = market-cap-weighted mean of those coins. All figures in USD."
            testid="table-panel"
          >
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Sector</th>
                    <th>Market cap</th>
                    <th>Share</th>
                    <th>Share Δ (1w)</th>
                    <th>7d</th>
                    <th>30d</th>
                    <th>Top coin</th>
                    <th>Top gainer (7d)</th>
                    <th>Top loser (7d)</th>
                  </tr>
                </thead>
                <tbody>
                  {rotation.stats.map((s) => (
                    <tr
                      key={s.id}
                      className={selected?.id === s.id ? 'selected' : ''}
                      onClick={() => setSelectedSector(s.id)}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setSelectedSector(s.id);
                      }}
                    >
                      <td>
                        <span
                          className="swatch"
                          style={{ background: s.color }}
                        />{' '}
                        {s.label}
                      </td>
                      <td>{fmtUsd(s.mcap)}</td>
                      <td>{s.share.toFixed(1)}%</td>
                      <td
                        className={
                          (rotation.shareDeltaPp[s.id] ?? 0) >= 0
                            ? 'up'
                            : 'down'
                        }
                      >
                        {fmtPp(rotation.shareDeltaPp[s.id])}
                      </td>
                      <td className={(s.change7d ?? 0) >= 0 ? 'up' : 'down'}>
                        {fmtPct(s.change7d)}
                      </td>
                      <td className={(s.change30d ?? 0) >= 0 ? 'up' : 'down'}>
                        {fmtPct(s.change30d)}
                      </td>
                      <td>
                        {s.topCoin
                          ? `${s.topCoin.name} (${fmtUsd(s.topCoin.market_cap)})`
                          : '—'}
                      </td>
                      <td>
                        {s.topGainer7d
                          ? `${s.topGainer7d.name} ${fmtPct(s.topGainer7d.price_change_percentage_7d_in_currency)}`
                          : '—'}
                      </td>
                      <td>
                        {s.topLoser7d
                          ? `${s.topLoser7d.name} ${fmtPct(s.topLoser7d.price_change_percentage_7d_in_currency)}`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          {selected && (
            <Panel
              title={`${selected.label} — top 10 coins`}
              sub={`CoinGecko category “${selected.id}”, top 10 by market cap. Prices in USD; changes vs USD. Snapshot: ${snap ? fmtDate(snap.fetchedAt) : ''}.`}
              testid="sector-panel"
            >
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Coin</th>
                      <th>Price</th>
                      <th>Market cap</th>
                      <th>Volume 24h</th>
                      <th>24h</th>
                      <th>7d</th>
                      <th>30d</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedCoins.map((c, i) => (
                      <tr key={c.id}>
                        <td>{i + 1}</td>
                        <td>
                          {c.name}{' '}
                          <span className="sym">{c.symbol.toUpperCase()}</span>
                        </td>
                        <td>{fmtPrice(c.current_price)}</td>
                        <td>{fmtUsd(c.market_cap)}</td>
                        <td>{fmtUsd(c.total_volume)}</td>
                        <td
                          className={
                            (c.price_change_percentage_24h_in_currency ?? 0) >=
                            0
                              ? 'up'
                              : 'down'
                          }
                        >
                          {fmtPct(c.price_change_percentage_24h_in_currency)}
                        </td>
                        <td
                          className={
                            (c.price_change_percentage_7d_in_currency ?? 0) >= 0
                              ? 'up'
                              : 'down'
                          }
                        >
                          {fmtPct(c.price_change_percentage_7d_in_currency)}
                        </td>
                        <td
                          className={
                            (c.price_change_percentage_30d_in_currency ?? 0) >=
                            0
                              ? 'up'
                              : 'down'
                          }
                        >
                          {fmtPct(c.price_change_percentage_30d_in_currency)}
                        </td>
                      </tr>
                    ))}
                    {selectedCoins.length === 0 && (
                      <tr>
                        <td colSpan={8} className="state">
                          No coins in this sector in the snapshot.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          <div className="grid-2">
            <Panel
              title="Solana onchain — trending pools"
              sub="GeckoTerminal (CoinGecko onchain) trending pools on network “solana”. 24h volume in USD. Snapshot time above."
              testid="pools-panel"
            >
              {snap.trendingPools.length === 0 && (
                <p className="state">No trending pools in this snapshot.</p>
              )}
              <ul className="pools">
                {snap.trendingPools.map((p, i) => (
                  <li key={p.address ?? i}>
                    <strong>{p.name ?? 'Unknown pool'}</strong>
                    <span>
                      24h volume:{' '}
                      {fmtUsd(p.h24VolumeUsd ? Number(p.h24VolumeUsd) : null)}
                    </span>
                    <span
                      className={
                        (p.h24PriceChange ? Number(p.h24PriceChange) : 0) >= 0
                          ? 'up'
                          : 'down'
                      }
                    >
                      24h:{' '}
                      {fmtPct(
                        p.h24PriceChange ? Number(p.h24PriceChange) : null,
                      )}
                    </span>
                    <span>
                      Reserve:{' '}
                      {fmtUsd(p.reserveUsd ? Number(p.reserveUsd) : null)}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel
              title="Solana ecosystem — top 10 live"
              sub="Live refresh via CoinGecko /coins/markets?category=solana-ecosystem (TanStack Query, 10-min cache). Falls back to the snapshot when the live call fails."
              testid="universe-panel"
            >
              {liveUniverseQuery.isPending && (
                <Loading what="the live Solana universe" />
              )}
              {liveUniverseQuery.isError && (
                <p className="state error">
                  Live refresh failed (
                  {liveUniverseQuery.error instanceof Error
                    ? liveUniverseQuery.error.message
                    : 'rate limit or network'}
                  ). Showing the snapshot top 10 instead.
                </p>
              )}
              <ol className="universe">
                {(
                  liveUniverseQuery.data ?? snap.solanaUniverse.slice(0, 10)
                ).map((c) => (
                  <li key={c.id}>
                    <strong>{c.name}</strong>{' '}
                    <span className="sym">{c.symbol.toUpperCase()}</span>
                    <span>{fmtPrice(c.current_price)}</span>
                    <span
                      className={
                        (c.price_change_percentage_7d_in_currency ?? 0) >= 0
                          ? 'up'
                          : 'down'
                      }
                    >
                      {fmtPct(c.price_change_percentage_7d_in_currency)} / 7d
                    </span>
                  </li>
                ))}
              </ol>
            </Panel>
          </div>
        </>
      )}

      <footer>
        <h2>Method &amp; sources</h2>
        <p>
          Sector market cap = sum of the top-10 coins in each CoinGecko category
          (GET /coins/markets?category=…). Weekly series = sum of the top-3
          coins per sector, sampled from 30-day daily market-cap history (GET
          /coins/&#123;id&#125;/market_chart?days=30). Shares are computed
          within the 7 tracked sectors only. CoinGecko reports market_cap=null
          for the solana-ecosystem category, so the Solana universe is measured
          directly from /coins/markets?category=solana-ecosystem. Trending pools
          come from GeckoTerminal (api.geckoterminal.com, network “solana”) —
          the path the CoinGecko skill prescribes for keyless onchain calls.
        </p>
        <p>
          Reproduce every number: <code>node scripts/fetch-data.mjs</code>{' '}
          re-fetches the snapshot from the live API (official SDK
          @coingecko/coingecko-typescript). No mock data anywhere in the demo
          path.
        </p>
        <p>
          Data by{' '}
          <a href="https://www.coingecko.com/" target="_blank" rel="noreferrer">
            CoinGecko
          </a>{' '}
          ·{' '}
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noreferrer"
          >
            CoinGecko API
          </a>{' '}
          · Built for the CoinGecko Long Tail hackathon (Analytics, Data &amp;
          Media track) · Not financial advice.
        </p>
      </footer>
    </div>
  );
}
