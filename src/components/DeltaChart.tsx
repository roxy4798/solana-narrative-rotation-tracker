// 1-week share-change histogram — Lightweight Charts HistogramSeries.
// Green = sector gained share, red = lost share. Each bar is one sector;
// labels are listed underneath (the time axis is the week-ending date).

import { ColorType, createChart, HistogramSeries } from 'lightweight-charts';
import { useEffect, useRef } from 'react';
import { fmtPp } from '../lib/format';
import type { SectorStats } from '../lib/rotation';

export default function DeltaChart({
  stats,
  shareDeltaPp,
}: {
  stats: SectorStats[];
  shareDeltaPp: Record<string, number>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || stats.length === 0) return;
    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: '#0d1117' },
        textColor: '#c9d1d9',
      },
      grid: {
        vertLines: { color: '#21262d' },
        horzLines: { color: '#21262d' },
      },
      width: el.clientWidth,
      height: 240,
      timeScale: { borderColor: '#30363d' },
      rightPriceScale: { borderColor: '#30363d' },
    });
    const series = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume', precision: 2 },
    });
    // One bar per sector, spaced one day apart on the time axis.
    const base = Date.now();
    const rows = [...stats].sort(
      (a, b) => (shareDeltaPp[b.id] ?? 0) - (shareDeltaPp[a.id] ?? 0),
    );
    series.setData(
      rows.map((s, i) => ({
        time: new Date(base - (rows.length - 1 - i) * 86400000)
          .toISOString()
          .slice(0, 10) as never,
        value: Number((shareDeltaPp[s.id] ?? 0).toFixed(2)),
        color: (shareDeltaPp[s.id] ?? 0) >= 0 ? '#14F195' : '#FF5C5C',
      })),
    );
    chart.timeScale().fitContent();
    const ro = new ResizeObserver(() =>
      chart.applyOptions({ width: el.clientWidth }),
    );
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.remove();
    };
  }, [stats, shareDeltaPp]);

  const rows = [...stats].sort(
    (a, b) => (shareDeltaPp[b.id] ?? 0) - (shareDeltaPp[a.id] ?? 0),
  );
  return (
    <div>
      <div
        ref={containerRef}
        data-testid="delta-chart"
        style={{ width: '100%' }}
      />
      <div className="legend">
        {rows.map((s) => (
          <span key={s.id} className="legend-item">
            <span className="swatch" style={{ background: s.color }} />
            {s.label}: {fmtPp(shareDeltaPp[s.id] ?? 0)}
          </span>
        ))}
      </div>
    </div>
  );
}
