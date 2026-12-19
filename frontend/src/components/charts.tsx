import type { ReactNode } from 'react';

/** Couleurs des séries : bleu pour le froid et la neige, orange pour la pluie. */
export const SERIES = {
  blue: '#257de0',
  orange: '#f47230',
  aqua: '#00b894',
  gray: '#94a3b8',
};

export interface ChartSeries {
  label: string;
  color: string;
  values: (number | null)[];
  kind: 'line' | 'bar';
}

const WIDTH = 360;
const HEIGHT = 96;
const PAD = { left: 30, right: 6, top: 8, bottom: 16 };

const niceStep = (range: number): number => {
  const rough = range / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const ratio = rough / power;
  return (ratio >= 5 ? 5 : ratio >= 2 ? 2 : 1) * power;
};

/**
 * Petit graphique horaire. Tous les graphiques d'une fiche partagent le même
 * axe du temps et le même repère de survol ; chacun a son propre axe vertical
 * (une seule grandeur par graphique).
 */
export const TimeChart = ({
  title,
  unit,
  series,
  hours,
  dayStarts,
  nowIndex,
  observedHours,
  hover,
  onHover,
  includeZero = false,
  children,
}: {
  title: string;
  unit: string;
  series: ChartSeries[];
  /** Nombre d'heures couvertes */
  hours: number;
  /** Indice de l'heure 0 de chaque jour, avec son libellé */
  dayStarts: { index: number; label: string }[];
  nowIndex: number;
  observedHours: number;
  hover: number | null;
  onHover: (index: number | null) => void;
  includeZero?: boolean;
  children?: ReactNode;
}) => {
  const all = series.flatMap((item) =>
    item.values.filter((value): value is number => value !== null),
  );
  if (all.length === 0) return null;
  let min = Math.min(...all);
  let max = Math.max(...all);
  const hasBars = series.some((item) => item.kind === 'bar');
  if (hasBars || includeZero) {
    min = Math.min(0, min);
    max = Math.max(0, max);
  }
  if (max - min < 1) max = min + 1;
  const step = niceStep(max - min);
  min = Math.floor(min / step) * step;
  max = Math.ceil(max / step) * step;

  const plotW = WIDTH - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (index: number): number =>
    PAD.left + (index / Math.max(1, hours - 1)) * plotW;
  const y = (value: number): number =>
    PAD.top + (1 - (value - min) / (max - min)) * plotH;
  const ticks: number[] = [];
  for (let tick = min; tick <= max + step / 2; tick += step) ticks.push(tick);
  const barW = Math.max(1, plotW / hours - 0.4);

  const locate = (clientX: number, target: SVGSVGElement): void => {
    const box = target.getBoundingClientRect();
    const ratio = ((clientX - box.left) / box.width) * WIDTH;
    const index = Math.round(((ratio - PAD.left) / plotW) * (hours - 1));
    onHover(Math.min(hours - 1, Math.max(0, index)));
  };

  return (
    <figure className="m-0">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
        <span className="font-medium text-slate-900">
          {title} <span className="font-normal text-slate-500">({unit})</span>
        </span>
        <span className="flex gap-3 text-slate-600">
          {series.map((item) => {
            const value = hover === null ? null : item.values[hover];
            return (
              <span key={item.label} className="flex items-center gap-1">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: item.color }}
                />
                {series.length > 1 && item.label}
                {value !== null && value !== undefined && (
                  <span className="font-semibold tabular-nums text-slate-900">
                    {value}
                  </span>
                )}
              </span>
            );
          })}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="block w-full touch-pan-y select-none"
        role="img"
        aria-label={title}
        onPointerMove={(event) => locate(event.clientX, event.currentTarget)}
        onPointerDown={(event) => locate(event.clientX, event.currentTarget)}
        onPointerLeave={() => onHover(null)}
      >
        {/* Passé mesuré : fond légèrement teinté */}
        {observedHours > 0 && (
          <rect
            x={PAD.left}
            y={PAD.top}
            width={x(Math.min(hours - 1, observedHours)) - PAD.left}
            height={plotH}
            fill="#f1f5f9"
          />
        )}
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke={tick === 0 ? '#94a3b8' : '#e2e8f0'}
              strokeWidth={tick === 0 ? 1 : 0.6}
            />
            <text
              x={PAD.left - 4}
              y={y(tick) + 3}
              textAnchor="end"
              fontSize="8"
              fill="#64748b"
            >
              {Math.round(tick * 10) / 10}
            </text>
          </g>
        ))}
        {dayStarts.map((day) => (
          <g key={day.index}>
            <line
              x1={x(day.index)}
              x2={x(day.index)}
              y1={PAD.top}
              y2={PAD.top + plotH}
              stroke="#e2e8f0"
              strokeWidth="0.6"
            />
            <text
              x={x(day.index + 12)}
              y={HEIGHT - 4}
              textAnchor="middle"
              fontSize="8"
              fill="#64748b"
            >
              {day.label}
            </text>
          </g>
        ))}
        {series.map((item) =>
          item.kind === 'bar' ? (
            <g key={item.label} fill={item.color}>
              {item.values.map((value, index) =>
                value ? (
                  <rect
                    key={index}
                    x={x(index) - barW / 2}
                    y={y(value)}
                    width={barW}
                    height={y(0) - y(value)}
                  />
                ) : null,
              )}
            </g>
          ) : (
            <polyline
              key={item.label}
              fill="none"
              stroke={item.color}
              strokeWidth="1.6"
              strokeLinejoin="round"
              points={item.values
                .flatMap((value, index) =>
                  value === null ? [] : [`${x(index)},${y(value)}`],
                )
                .join(' ')}
            />
          ),
        )}
        {nowIndex >= 0 && nowIndex < hours && (
          <g>
            <line
              x1={x(nowIndex)}
              x2={x(nowIndex)}
              y1={PAD.top - 4}
              y2={PAD.top + plotH}
              stroke="#0f2a43"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
          </g>
        )}
        {hover !== null && (
          <line
            x1={x(hover)}
            x2={x(hover)}
            y1={PAD.top}
            y2={PAD.top + plotH}
            stroke="#475569"
            strokeWidth="0.8"
          />
        )}
        {hover !== null &&
          series.map((item) => {
            const value = item.values[hover];
            return item.kind === 'line' &&
              value !== null &&
              value !== undefined ? (
              <circle
                key={item.label}
                cx={x(hover)}
                cy={y(value)}
                r="3.5"
                fill={item.color}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            ) : null;
          })}
      </svg>
      {children}
    </figure>
  );
};
