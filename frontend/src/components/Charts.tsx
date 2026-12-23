import { useId } from 'react';

export const CHART_COLORS = [
  '#742835',
  '#b25e24',
  '#c98a4b',
  '#8a4b57',
  '#5a3a5e',
  '#3f5b6b',
  '#4b6b4a',
  '#9a7b5f',
  '#d0a98f',
  '#6e2f3a',
];

export interface BarDatum {
  label: string;
  value: number;
  formatted: string;
  meta?: string;
}

/** Bar chart horizontal berbasis CSS (responsif, tanpa library eksternal). */
export function HorizontalBars({
  items,
  ariaLabel = 'Grafik batang',
}: {
  items: BarDatum[];
  ariaLabel?: string;
}) {
  const max = Math.max(...items.map((item) => item.value), 1);
  return (
    <ul className="bar-list" aria-label={ariaLabel}>
      {items.map((item, index) => {
        const pct = item.value > 0 ? Math.max((item.value / max) * 100, 3) : 0;
        return (
          <li className="bar-row" key={`${item.label}-${index}`}>
            <div className="bar-head">
              <span className="bar-label">{item.label}</span>
              <span className="bar-value">{item.formatted}</span>
            </div>
            <div className="bar-track" role="presentation">
              <div
                className="bar-fill"
                style={{ width: `${pct}%`, animationDelay: `${index * 70}ms` }}
              />
            </div>
            {item.meta && <div className="bar-meta">{item.meta}</div>}
          </li>
        );
      })}
    </ul>
  );
}

export interface DonutDatum {
  label: string;
  value: number;
}

/** Donut chart SVG (distribusi proporsional). */
export function DonutChart({
  items,
  total,
  centerValue,
  centerLabel,
}: {
  items: DonutDatum[];
  total: number;
  centerValue: string;
  centerLabel: string;
}) {
  const gradientId = useId().replace(/:/g, '');
  const safeTotal = total > 0 ? total : 1;
  let offset = 0;
  const segments = items.map((item, index) => {
    const pct = (item.value / safeTotal) * 100;
    const seg = {
      ...item,
      pct,
      offset,
      color: CHART_COLORS[index % CHART_COLORS.length],
    };
    offset += pct;
    return seg;
  });

  return (
    <div className="donut-wrap">
      <div className="donut-chart">
        <svg viewBox="0 0 42 42" role="img" aria-label={`Distribusi ${centerLabel}`}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f3e6db" />
              <stop offset="100%" stopColor="#fbf7f3" />
            </linearGradient>
          </defs>
          <circle cx="21" cy="21" r="15.9155" fill="none" stroke={`url(#${gradientId})`} strokeWidth="5.4" />
          {segments.map((seg, index) => (
            <circle
              key={`${seg.label}-${index}`}
              cx="21"
              cy="21"
              r="15.9155"
              fill="none"
              stroke={seg.color}
              strokeWidth="5.4"
              pathLength={100}
              strokeDasharray={`${seg.pct} ${100 - seg.pct}`}
              strokeDashoffset={-seg.offset}
              transform="rotate(-90 21 21)"
              className="donut-seg"
            >
              <title>{`${seg.label}: ${seg.value} pesanan (${seg.pct.toFixed(1)}%)`}</title>
            </circle>
          ))}
        </svg>
        <div className="donut-center">
          <strong>{centerValue}</strong>
          <span>{centerLabel}</span>
        </div>
      </div>
    </div>
  );
}
