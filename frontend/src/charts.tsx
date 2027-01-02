/* eslint-disable react-refresh/only-export-components -- chart helpers live with their components. */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cx, formatNumber } from './ui';

import { t } from './i18n';
/**
 * Dependency-free SVG/HTML charts for the dashboard.
 *
 * Series colours are a validated two-slot categorical pair (CVD-safe, >= 3:1 on
 * the white surface). Status colours stay reserved for states and always ship
 * with an icon and a label. Text uses ink tokens, never the series colour.
 */
export const SERIES_COLORS = ['#2a78d6', '#eb6834'] as const;

export type TrendSeries = { id: string; name: string; color: string };
export type TrendPoint = { label: string; longLabel: string; values: number[] };

/** Round, human-friendly axis ticks from zero to at least `maxValue`. */
export function axisTicks(maxValue: number): number[] {
  const target = Math.max(1, maxValue);
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = [0.2, 0.5, 1, 2, 5, 10]
    .map((multiple) => multiple * magnitude)
    .find((candidate) => candidate >= 1 && target / candidate <= 5)!;
  const count = Math.ceil(target / step);
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

function useMeasuredWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width;
      if (next) setWidth(Math.round(next));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const HEIGHT = 236;
const MARGIN = { top: 14, right: 16, bottom: 28, left: 40 };

export function TrendChart({
  label,
  series,
  points,
  unit = '',
  reference,
}: {
  label: string;
  series: TrendSeries[];
  points: TrendPoint[];
  unit?: string;
  reference?: { value: number; label: string };
}) {
  const [ref, width] = useMeasuredWidth(640);
  const [active, setActive] = useState<number | null>(null);
  const hintId = useId();
  const current =
    active === null ? null : Math.min(active, Math.max(0, points.length - 1));

  const innerWidth = Math.max(40, width - MARGIN.left - MARGIN.right);
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const highest = Math.max(
    reference?.value ?? 0,
    ...points.flatMap((point) => point.values),
  );
  const ticks = axisTicks(highest);
  const top = ticks[ticks.length - 1];
  const stepX = points.length > 1 ? innerWidth / (points.length - 1) : 0;
  const x = (index: number) =>
    MARGIN.left + (points.length > 1 ? index * stepX : innerWidth / 2);
  const y = (value: number) =>
    MARGIN.top + innerHeight - (value / top) * innerHeight;
  const labelEvery = stepX > 0 ? Math.max(1, Math.ceil(44 / stepX)) : 1;
  const suffix = unit ? ` ${unit}` : '';

  function indexFromPointer(clientX: number, bounds: DOMRect) {
    if (points.length < 2 || bounds.width === 0) return 0;
    // Pointer coordinates are on-screen pixels; the drawing may be zoomed.
    const offset = ((clientX - bounds.left) * width) / bounds.width;
    const ratio = (offset - MARGIN.left) / innerWidth;
    return Math.min(
      points.length - 1,
      Math.max(0, Math.round(ratio * (points.length - 1))),
    );
  }

  return (
    <div
      className="trend-chart"
      ref={ref}
      role="group"
      tabIndex={0}
      aria-label={label}
      aria-describedby={hintId}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          const move = event.key === 'ArrowRight' ? 1 : -1;
          setActive((value) =>
            value === null
              ? move > 0
                ? 0
                : points.length - 1
              : Math.min(points.length - 1, Math.max(0, value + move)),
          );
        }
        if (event.key === 'Escape') setActive(null);
      }}
      onBlur={() => setActive(null)}
    >
      <span className="visually-hidden" id={hintId}>
        {t(
          'Utilisez les flèches gauche et droite pour lire les valeurs mois par mois.',
        )}
      </span>
      <svg
        width={width}
        height={HEIGHT}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        aria-hidden="true"
        onPointerMove={(event) =>
          setActive(
            indexFromPointer(
              event.clientX,
              event.currentTarget.getBoundingClientRect(),
            ),
          )
        }
        onPointerLeave={() => setActive(null)}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              className={tick === 0 ? 'chart-baseline' : 'chart-grid'}
              x1={MARGIN.left}
              x2={width - MARGIN.right}
              y1={y(tick)}
              y2={y(tick)}
            />
            <text
              className="chart-tick"
              x={MARGIN.left - 8}
              y={y(tick)}
              textAnchor="end"
              dominantBaseline="middle"
            >
              {formatNumber(tick)}
            </text>
          </g>
        ))}
        {points.map(
          (point, index) =>
            (points.length - 1 - index) % labelEvery === 0 && (
              <text
                className="chart-tick"
                key={point.longLabel}
                x={x(index)}
                y={HEIGHT - 8}
                textAnchor="middle"
              >
                {point.label}
              </text>
            ),
        )}
        {reference && (
          <g>
            <line
              className="chart-reference"
              x1={MARGIN.left}
              x2={width - MARGIN.right}
              y1={y(reference.value)}
              y2={y(reference.value)}
            />
          </g>
        )}
        {current !== null && (
          <line
            className="chart-crosshair"
            x1={x(current)}
            x2={x(current)}
            y1={MARGIN.top}
            y2={MARGIN.top + innerHeight}
          />
        )}
        {series.map((entry, seriesIndex) => (
          <g key={entry.id}>
            <path
              className="chart-line"
              stroke={entry.color}
              d={points
                .map(
                  (point, index) =>
                    `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)} ${y(point.values[seriesIndex]).toFixed(1)}`,
                )
                .join(' ')}
            />
            {points.map(
              (point, index) =>
                (index === current ||
                  (current === null && index === points.length - 1)) && (
                  <circle
                    className="chart-dot"
                    key={point.longLabel}
                    cx={x(index)}
                    cy={y(point.values[seriesIndex])}
                    r={4.5}
                    fill={entry.color}
                  />
                ),
            )}
          </g>
        ))}
        {reference && (
          <text
            className="chart-reference-label"
            x={width - MARGIN.right}
            y={y(reference.value) - 6}
            textAnchor="end"
          >
            {reference.label}
          </text>
        )}
      </svg>
      {current !== null && points[current] && (
        <div
          className="chart-tooltip"
          role="status"
          style={{
            insetInlineStart: `${Math.min(width - 84, Math.max(84, x(current)))}px`,
          }}
        >
          <strong>{points[current].longLabel}</strong>
          {series.map((entry, seriesIndex) => (
            <span key={entry.id}>
              <i style={{ background: entry.color }} aria-hidden="true" />
              {entry.name}
              <b>
                {formatNumber(points[current].values[seriesIndex])}
                {suffix}
              </b>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function ChartLegend({ series }: { series: TrendSeries[] }) {
  return (
    <ul className="chart-legend" aria-label={t('Légende')}>
      {series.map((entry) => (
        <li key={entry.id}>
          <i style={{ background: entry.color }} aria-hidden="true" />
          {entry.name}
        </li>
      ))}
    </ul>
  );
}

export type BarRow = {
  id: string;
  label: string;
  value: number;
  display: string;
  detail?: string;
  dimmed?: boolean;
};

export function BarList({
  rows,
  max,
  label,
}: {
  rows: BarRow[];
  max: number;
  label: string;
}) {
  return (
    <ul className="bar-list" aria-label={label}>
      {rows.map((row) => (
        <li
          key={row.id}
          className={cx(row.dimmed && 'bar-dimmed')}
          title={row.detail}
        >
          <span className="bar-label">{row.label}</span>
          <span className="bar-track" aria-hidden="true">
            <span
              style={{
                inlineSize: `${max > 0 ? Math.min(100, (row.value / max) * 100) : 0}%`,
              }}
            />
          </span>
          <strong>{row.display}</strong>
          {row.detail && <small>{row.detail}</small>}
        </li>
      ))}
    </ul>
  );
}

export type Segment = {
  id: string;
  label: string;
  value: number;
  tone: 'success' | 'warning' | 'danger';
  icon: ReactNode;
};

export function SegmentBar({
  segments,
  label,
}: {
  segments: Segment[];
  label: string;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const share = (value: number) => (total > 0 ? (value / total) * 100 : 0);
  return (
    <div className="segment-chart">
      <div
        className="segment-bar"
        role="img"
        aria-label={`${label} : ${segments
          .map((segment) => `${segment.label} ${segment.value}`)
          .join(', ')}`}
      >
        {segments.map(
          (segment) =>
            segment.value > 0 && (
              <span
                key={segment.id}
                className={`segment-${segment.tone}`}
                style={{ flexGrow: segment.value }}
                title={`${segment.label} : ${segment.value}`}
              />
            ),
        )}
      </div>
      <ul className="segment-legend">
        {segments.map((segment) => (
          <li key={segment.id}>
            <span className={`segment-key segment-${segment.tone}`}>
              {segment.icon}
            </span>
            <span>{segment.label}</span>
            <strong>{formatNumber(segment.value)}</strong>
            <small>{formatNumber(share(segment.value), 1)} %</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
