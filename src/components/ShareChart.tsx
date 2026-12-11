// Sector-share chart — TradingView Lightweight Charts (official library).
// One AreaSeries per sector: share of tracked-sector market cap, week by week.

import { AreaSeries, ColorType, createChart } from 'lightweight-charts';
import { useEffect, useRef, useState } from 'react';
import type { WeeklyPoint } from '../lib/rotation';
import type { Sector } from '../lib/types';

export default function ShareChart({
  weekly,
  sectors,
}: {
  weekly: WeeklyPoint[];
  sectors: Sector[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const el = containerRef.current;
    if (!el || weekly.length === 0) return;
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
      height: 320,
      timeScale: { borderColor: '#30363d' },
      rightPriceScale: { borderColor: '#30363d' },
    });
    const seriesList = sectors.map((s) => {
      const series = chart.addSeries(AreaSeries, {
        lineColor: s.color,
        topColor: `${s.color}55`,
        bottomColor: `${s.color}05`,
        lineWidth: 2,
        title: s.label,
        visible: !hidden[s.id],
        priceFormat: { type: 'volume', precision: 1 },
      });
      series.setData(
        weekly.map((w) => ({
          time: w.isoDay as never,
          value: Number((w.shares[s.id] ?? 0).toFixed(2)),
        })),
      );
      return series;
    });
    chart.timeScale().fitContent();
    const ro = new ResizeObserver(() =>
      chart.applyOptions({ width: el.clientWidth }),
    );
    ro.observe(el);
    return () => {
      ro.disconnect();
      chart.remove();
      void seriesList;
    };
  }, [weekly, sectors, hidden]);

  return (
    <div>
      <div
        ref={containerRef}
        data-testid="share-chart"
        style={{ width: '100%' }}
      />
      <div className="legend">
        {sectors.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`legend-item${hidden[s.id] ? ' off' : ''}`}
            onClick={() => setHidden((h) => ({ ...h, [s.id]: !h[s.id] }))}
            aria-pressed={!hidden[s.id]}
          >
            <span className="swatch" style={{ background: s.color }} />
            {s.label}
          </button>
        ))}
        <span className="legend-note">
          Click a sector to hide / show it. Values: share of tracked-sector
          market cap, %.
        </span>
      </div>
    </div>
  );
}
