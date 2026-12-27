import { useWideScreen } from '../hooks';
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';

/** Couleurs des séries ; celles qui ont un sens météo sont dans weatherColors. */
export const SERIES = {
  blue: '#257de0',
  aqua: '#00b894',
  gray: '#94a3b8',
};

/** Couleur par paliers : chaque palier vaut à partir de `from`. */
export type ColorSteps = { from: number; color: string }[];

export interface ChartSeries {
  label: string;
  color: string;
  values: (number | null)[];
  kind: 'line' | 'bar';
  /** Ligne : couleur selon la valeur, par paliers (au lieu de `color`) */
  steps?: ColorSteps;
  /** Barres : couleur selon la valeur (au lieu de `color`) */
  barColor?: (value: number) => string;
  /** Ligne en pointillés : une estimation */
  dashed?: boolean;
}

/** Zone de fond d'un graphique, entre deux valeurs, avec sa légende. */
export interface ChartZone {
  from?: number;
  to?: number;
  color: string;
  label: string;
  /** Couleur de la pastille de légende, plus soutenue que le fond */
  swatch?: string;
}

/**
 * Place sur un axe horaire des valeurs datées (toutes les six heures par
 * exemple) : interpolées entre deux valeurs séparées de `maxGapHours` au
 * plus, absentes ailleurs. Une limite pluie-neige, donnée seulement quand il
 * précipite, n'est ainsi jamais tirée par-dessus une période sèche.
 */
export const onHourlyAxis = (
  start: string,
  hours: number,
  points: { time: string; value: number | undefined }[],
  maxGapHours = 6,
): (number | null)[] => {
  const origin = Date.parse(`${start}:00Z`);
  const placed = points.flatMap(({ time, value }) =>
    value === undefined
      ? []
      : [{ index: (Date.parse(`${time}:00Z`) - origin) / 3_600_000, value }],
  );
  const values: (number | null)[] = Array.from({ length: hours }, () => null);
  placed.forEach((point, k) => {
    if (point.index >= 0 && point.index < hours)
      values[point.index] = point.value;
    const next = placed[k + 1];
    if (!next || next.index - point.index > maxGapHours) return;
    for (let index = point.index + 1; index < next.index; index += 1) {
      if (index < 0 || index >= hours) continue;
      const t = (index - point.index) / (next.index - point.index);
      values[index] = Math.round(point.value + t * (next.value - point.value));
    }
  });
  return values;
};

/** Suites de valeurs consécutives non nulles d'une série, avec leur indice. */
export const segmentsOf = (
  values: (number | null)[],
): { index: number; value: number }[][] => {
  const segments: { index: number; value: number }[][] = [];
  let current: { index: number; value: number }[] = [];
  values.forEach((value, index) => {
    if (value === null) {
      if (current.length > 0) segments.push(current);
      current = [];
    } else current.push({ index, value });
  });
  if (current.length > 0) segments.push(current);
  return segments;
};

/** Couleur du palier où tombe une valeur. */
export const stepColor = (steps: ColorSteps, value: number): string =>
  [...steps].sort((a, b) => b.from - a.from).find((step) => value >= step.from)
    ?.color ??
  steps[0]?.color ??
  '#000000';

const hexToRgb = (hex: string): number[] =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** Dégradé continu entre des couleurs ancrées sur des valeurs. */
export const gradientColor =
  (anchors: [value: number, color: string][]) =>
  (value: number): string => {
    const first = anchors[0];
    const last = anchors[anchors.length - 1];
    if (!first || !last) return '#000000';
    if (value <= first[0]) return first[1];
    if (value >= last[0]) return last[1];
    for (let i = 1; i < anchors.length; i += 1) {
      const [toValue, toColor] = anchors[i]!;
      const [fromValue, fromColor] = anchors[i - 1]!;
      if (value <= toValue) {
        const t = (value - fromValue) / (toValue - fromValue);
        const from = hexToRgb(fromColor);
        const to = hexToRgb(toColor);
        return `rgb(${from.map((c, k) => Math.round(c + t * ((to[k] ?? 0) - c))).join(',')})`;
      }
    }
    return last[1];
  };

/**
 * Sur téléphone les graphiques défilent horizontalement : titres et légendes
 * restent collés à gauche, sur la largeur visible (`--view`, posée par le
 * conteneur qui défile).
 */
export const STICKY_LEFT =
  'sticky left-0 w-[var(--view,100%)] lg:static lg:w-auto';

export interface LegendItem {
  color: string;
  label: string;
}

/** Légende d'un graphique : pastilles de couleur et leur sens. */
export const ChartLegend = ({
  items,
  inline = false,
}: {
  items: LegendItem[];
  /** Sur la ligne du titre, plutôt que sous le graphique */
  inline?: boolean;
}) => (
  <div
    className={`${inline ? 'mr-auto' : 'mt-1'} flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-base-content/70 ${STICKY_LEFT}`}
  >
    {items.map((item) => (
      <span key={item.label} className="flex items-center gap-1">
        <span
          className="inline-block h-2.5 w-2.5 rounded-sm ring-1 ring-black/10"
          style={{ background: item.color }}
        />
        {item.label}
      </span>
    ))}
  </div>
);

const NUMBER = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const spoken = (value: number): string =>
  NUMBER.format(value).replace('-', '−');

/**
 * Un graphique en une phrase, pour qui ne le voit pas : l'étendue de chaque
 * courbe, ou le maximum pour des barres (leur minimum est presque toujours 0).
 */
export const chartSummary = (
  title: string,
  unit: string,
  series: Pick<ChartSeries, 'label' | 'values' | 'kind'>[],
  emptyLabel?: string,
): string => {
  const ranges = series.flatMap(({ label, values, kind }) => {
    const known = values.filter((value): value is number => value !== null);
    if (known.length === 0) return [];
    const min = Math.min(...known);
    const max = Math.max(...known);
    const range =
      kind === 'bar'
        ? `jusqu’à ${spoken(max)}`
        : min === max
          ? `${spoken(min)} tout du long`
          : `de ${spoken(min)} à ${spoken(max)}`;
    return [{ label, range, max }];
  });
  if (ranges.length === 0) return `${title} : pas de donnée sur la période.`;
  if (emptyLabel && ranges.every(({ max }) => max === 0)) {
    return `${emptyLabel}.`;
  }
  const text = ranges
    .map(({ label, range }) =>
      series.length > 1
        ? // La première lettre seulement : « iso 0 °C » garde son unité.
          `${label.charAt(0).toLowerCase()}${label.slice(1)} ${range}`
        : range,
    )
    .join(', ');
  return `${title}, en ${unit} : ${text}.`;
};

const AXIS = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 1,
  useGrouping: false,
});
/** Valeur d'un axe ou d'une courbe, écrite comme sur le reste du site. */
export const axisNumber = (value: number): string =>
  // Un cumul de pas décimaux peut finir juste sous zéro : jamais de « −0 ».
  AXIS.format(Math.round(value * 10) / 10 || 0).replace('-', '−');

/** Place de la plus longue valeur d'une courbe, en caractères. */
const valueWidth = (values: (number | null)[]): number =>
  Math.max(
    0,
    ...values.map((value) => (value === null ? 0 : axisNumber(value).length)),
  );

/**
 * Consigne, remplacée au survol par ce qu'il montre. Les deux partagent la même
 * place : ce qui suit ne bouge pas quand l'une prend celle de l'autre.
 */
export const HoverText = ({
  idle,
  children,
  className = '',
}: {
  idle: string;
  /** Texte du survol ; absent, la consigne s'affiche */
  children?: ReactNode;
  className?: string;
}) => (
  <p className={`grid text-xs text-base-content/70 ${className}`}>
    <span className={`[grid-area:1/1] ${children ? 'invisible' : ''}`}>
      {idle}
    </span>
    {children && <span className="[grid-area:1/1]">{children}</span>}
  </p>
);

/** Largeur supposée le temps de mesurer la vraie (px). */
const WIDTH = 360;
/** Hauteur fixe (px) : elle ne dépend pas de la largeur mesurée. */
const HEIGHT = 116;
const FONT_SIZE = 11;

/**
 * daisyUI met en ligne et rogne les `figure` d'une carte, pour y loger des
 * images : un graphique garde sa mise en page et ses libellés collants.
 */
const FIGURE = 'block overflow-visible rounded-none';

/**
 * Largeur réelle d'un élément, tenue à jour. Lue avant le premier affichage,
 * pour que rien ne bouge ensuite ; inutile si elle est déjà connue.
 */
const useWidth = (
  element: RefObject<HTMLElement | null>,
  known: boolean,
): number | undefined => {
  const [width, setWidth] = useState<number>();
  useLayoutEffect(() => {
    const target = element.current;
    if (!target || known) return undefined;
    const measure = (): void => setWidth(target.clientWidth || undefined);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(target);
    return () => observer.disconnect();
  }, [element, known]);
  return width;
};

/** Pas de graduation « rond » (1, 2, 5 × 10ⁿ), pour trois ou quatre traits. */
export const niceStep = (range: number): number => {
  const rough = range / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const ratio = rough / power;
  return (ratio >= 7 ? 10 : ratio >= 3.5 ? 5 : ratio >= 1.5 ? 2 : 1) * power;
};

/**
 * Petit graphique horaire. Tous les graphiques d'une fiche partagent le même
 * axe du temps et le même repère de survol ; chacun a son propre axe vertical
 * (une seule grandeur par graphique). Toujours dessiné à l'échelle 1 : son
 * texte garde la même taille sur tous les écrans.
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
  zones,
  legend,
  emptyLabel,
  pixelWidth,
  axisWidth,
  stepsPerDay = 24,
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
  /**
   * Largeur imposée en pixels, pour défiler horizontalement, graduations
   * collées à gauche ; sans elle, le graphique prend la place qu'il a.
   */
  pixelWidth?: number;
  /** Pas par jour (24 pour des heures) : place le libellé au milieu du jour */
  stepsPerDay?: number;
  /** Marge gauche, quand elle s'aligne sur les libellés du bandeau météo */
  axisWidth?: number;
  /** Texte affiché à la place du graphique quand toutes les valeurs sont nulles */
  emptyLabel?: string;
  /** Zones de fond (plages de valeurs), légendées sous le graphique */
  zones?: ChartZone[];
  /** Légende des couleurs, quand il n'y a pas de zones */
  legend?: LegendItem[];
  children?: ReactNode;
}) => {
  const gradientId = useId();
  const figure = useRef<HTMLElement>(null);
  const measured = useWidth(figure, pixelWidth !== undefined);
  const W = pixelWidth ?? measured ?? WIDTH;
  const H = HEIGHT;
  // Le bandeau météo va jusqu'au bord droit : un graphique aligné dessus aussi.
  const aligned = pixelWidth !== undefined || axisWidth !== undefined;
  // Large, la légende tient à côté du titre : une ligne de moins par graphique.
  const wide = useWideScreen();
  const inlineLegend = wide && axisWidth !== undefined;
  const legendItems =
    zones?.map((zone) => ({
      color: zone.swatch ?? zone.color,
      label: zone.label,
    })) ??
    legend ??
    [];
  const pad = {
    left: axisWidth ?? (aligned ? 72 : 40),
    right: aligned ? 0 : 6,
    top: 6,
    bottom: 18,
  };
  const all = series.flatMap((item) =>
    item.values.filter((value): value is number => value !== null),
  );
  const noData = all.length === 0;
  const nothing = !noData && all.every((value) => value === 0);
  // Un graphique vide tient en une ligne : elle dit qu'il n'y a rien (ou pas de
  // donnée), sans axes à lire pour l'apprendre.
  const empty = noData
    ? 'Pas de donnée disponible'
    : nothing
      ? emptyLabel
      : undefined;
  let min = noData ? 0 : Math.min(...all);
  let max = noData ? 1 : Math.max(...all);
  const hasBars = series.some((item) => item.kind === 'bar');
  if (hasBars || includeZero) {
    min = Math.min(0, min);
    max = Math.max(0, max);
  }
  if (max - min < 1) max = min + 1;
  const step = niceStep(max - min);
  min = Math.floor(min / step) * step;
  max = Math.ceil(max / step) * step;

  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  /** Bord gauche d'un pas de temps : début de jour, maintenant. */
  const edge = (index: number): number =>
    aligned ? pad.left + (index / hours) * plotW : x(index);
  /**
   * Où tracer la valeur d'un pas. Sous un bandeau météo, au milieu de sa case,
   * pour que les deux se lisent à la verticale ; sinon d'un bord à l'autre.
   */
  const x = (index: number): number =>
    pad.left +
    (aligned ? (index + 0.5) / hours : index / Math.max(1, hours - 1)) * plotW;
  /** Milieu d'un jour (ou d'un mois), écourté s'il dépasse la période. */
  const middle = (at: number): number => {
    const from = dayStarts[at]!.index;
    return aligned
      ? (edge(from) + edge(dayStarts[at + 1]?.index ?? hours)) / 2
      : x(from + stepsPerDay / 2);
  };
  const y = (value: number): number =>
    pad.top + (1 - (value - min) / (max - min)) * plotH;
  const ticks: number[] = [];
  for (let tick = min; tick <= max + step / 2; tick += step) ticks.push(tick);
  const barW = Math.max(1, plotW / hours - 0.4);

  /** Dégradé vertical à paliers nets, pour colorer une ligne selon la valeur. */
  const gradientStops = (
    steps: ColorSteps,
  ): { offset: number; color: string }[] => {
    const offset = (value: number): number => (max - value) / (max - min);
    const stops = [{ offset: 0, color: stepColor(steps, max) }];
    for (const step of [...steps].sort((a, b) => b.from - a.from)) {
      if (step.from <= min || step.from >= max) continue;
      stops.push({
        offset: offset(step.from),
        color: stepColor(steps, step.from),
      });
      stops.push({
        offset: offset(step.from),
        color: stepColor(steps, step.from - 1e-6),
      });
    }
    stops.push({ offset: 1, color: stepColor(steps, min) });
    return stops;
  };
  const visibleZones = (zones ?? []).filter(
    (zone) => (zone.from ?? -Infinity) < max && (zone.to ?? Infinity) > min,
  );

  const locate = (clientX: number, target: SVGSVGElement): void => {
    const box = target.getBoundingClientRect();
    const ratio = ((clientX - box.left) / box.width) * W;
    const share = (ratio - pad.left) / plotW;
    const index = aligned
      ? Math.floor(share * hours)
      : Math.round(share * (hours - 1));
    onHover(Math.min(hours - 1, Math.max(0, index)));
  };

  const caption = (
    <figcaption
      className={`flex flex-wrap items-baseline justify-between gap-x-3 text-xs ${STICKY_LEFT}`}
    >
      <span className="font-medium text-base-content">
        {title}{' '}
        <span className="font-normal text-base-content/70">({unit})</span>
      </span>
      {legendItems.length > 0 && inlineLegend && !empty && (
        <ChartLegend items={legendItems} inline />
      )}
      <span className="flex min-h-4 gap-3 text-base-content/70">
        {/* La place des valeurs est toujours prise : rien ne bouge au survol.
            Une seule courbe : le titre la nomme, sa pastille n'apprend rien
            tant qu'aucune valeur ne la suit. */}
        {!empty &&
          series.map((item) => {
            const value = hover === null ? null : item.values[hover];
            const last = [...item.values].reverse().find((v) => v !== null);
            const dot = item.steps
              ? stepColor(item.steps, value ?? last ?? 0)
              : item.color;
            return (
              <span
                key={item.label}
                className={`flex items-center gap-1 ${series.length === 1 && hover === null ? 'invisible' : ''}`}
              >
                {item.dashed ? (
                  // Mêmes tirets que la courbe : si court, un contour pointillé
                  // serait dessiné plein.
                  <span
                    className="h-0.5 w-4.5"
                    style={{
                      background: `repeating-linear-gradient(90deg, ${dot} 0 4px, transparent 4px 7px)`,
                    }}
                  />
                ) : (
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ background: dot }}
                  />
                )}
                {series.length > 1 && item.label}
                <span
                  className="text-right font-semibold tabular-nums text-base-content"
                  style={{ minWidth: `${valueWidth(item.values)}ch` }}
                >
                  {value !== null && value !== undefined && axisNumber(value)}
                </span>
              </span>
            );
          })}
      </span>
    </figcaption>
  );
  if (empty) {
    return (
      <figure ref={figure} className={FIGURE}>
        {caption}
        <p className={`mt-1 text-xs text-base-content/70 ${STICKY_LEFT}`}>
          {empty}
        </p>
      </figure>
    );
  }
  return (
    <figure ref={figure} className={FIGURE}>
      {caption}
      <div className="sticky left-0 z-10 h-0 w-0">
        <div
          className="absolute left-0 top-0 bg-base-100"
          style={{ width: pad.left - (aligned ? 8 : 4), height: H }}
        >
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-1 text-[11px] leading-none tabular-nums text-base-content/70"
              style={{ top: y(tick) - 5 }}
            >
              {axisNumber(tick)}
            </span>
          ))}
        </div>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        height={H}
        className="block w-full touch-manipulation select-none"
        role="img"
        aria-label={chartSummary(title, unit, series, emptyLabel)}
        onPointerMove={(event) => locate(event.clientX, event.currentTarget)}
        onPointerDown={(event) => locate(event.clientX, event.currentTarget)}
        onPointerLeave={() => onHover(null)}
      >
        <defs>
          {series.map((item, index) =>
            item.kind === 'line' && item.steps ? (
              <linearGradient
                key={item.label}
                id={`${gradientId}-${index}`}
                gradientUnits="userSpaceOnUse"
                x1="0"
                x2="0"
                y1={y(max)}
                y2={y(min)}
              >
                {gradientStops(item.steps).map((stop, k) => (
                  <stop key={k} offset={stop.offset} stopColor={stop.color} />
                ))}
              </linearGradient>
            ) : null,
          )}
        </defs>
        {/* Zones de fond, sous tout le reste */}
        {visibleZones.map((zone) => {
          const top = y(Math.min(max, zone.to ?? max));
          const bottom = y(Math.max(min, zone.from ?? min));
          return (
            <rect
              key={zone.label}
              x={pad.left}
              y={top}
              width={plotW}
              height={Math.max(0, bottom - top)}
              fill={zone.color}
            />
          );
        })}
        {/* Passé mesuré : fond légèrement teinté */}
        {observedHours > 0 && (
          <rect
            x={pad.left}
            y={pad.top}
            width={
              edge(Math.min(aligned ? hours : hours - 1, observedHours)) -
              pad.left
            }
            height={plotH}
            fill="#64748b"
            fillOpacity={visibleZones.length > 0 ? 0.08 : 0.07}
          />
        )}
        {ticks.map((tick) => (
          <line
            key={tick}
            x1={pad.left}
            x2={W - pad.right}
            y1={y(tick)}
            y2={y(tick)}
            stroke={
              tick === 0 ? 'var(--color-chart-zero)' : 'var(--color-chart-grid)'
            }
            strokeWidth={tick === 0 ? 1 : 0.6}
          />
        ))}
        {dayStarts.map((day, at) => (
          <g key={day.index}>
            <line
              x1={edge(day.index)}
              x2={edge(day.index)}
              y1={pad.top}
              y2={pad.top + plotH}
              stroke="var(--color-chart-grid)"
              strokeWidth="0.6"
            />
            <text
              x={middle(at)}
              y={H - 4}
              textAnchor="middle"
              fontSize={FONT_SIZE}
              fill="var(--color-chart-text)"
            >
              {day.label}
            </text>
          </g>
        ))}
        {series.map((item, seriesIndex) =>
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
                    fill={item.barColor ? item.barColor(value) : undefined}
                  />
                ) : null,
              )}
            </g>
          ) : (
            <g
              key={item.label}
              fill={item.color}
              stroke={
                item.steps ? `url(#${gradientId}-${seriesIndex})` : item.color
              }
            >
              {/* Une ligne par suite de valeurs : rien n'est tracé où il en manque */}
              {segmentsOf(item.values).map((segment) =>
                segment.length === 1 ? (
                  <circle
                    key={segment[0]!.index}
                    cx={x(segment[0]!.index)}
                    cy={y(segment[0]!.value)}
                    r="1.8"
                    stroke="none"
                  />
                ) : (
                  <polyline
                    key={segment[0]!.index}
                    fill="none"
                    strokeDasharray={item.dashed ? '4 3' : undefined}
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                    points={segment
                      .map(({ index, value }) => `${x(index)},${y(value)}`)
                      .join(' ')}
                  />
                ),
              )}
            </g>
          ),
        )}
        {nowIndex >= 0 && nowIndex < hours && (
          <g>
            <line
              x1={edge(nowIndex)}
              x2={edge(nowIndex)}
              y1={pad.top - 4}
              y2={pad.top + plotH}
              stroke="var(--color-base-content)"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
          </g>
        )}
        {hover !== null && (
          <line
            x1={x(hover)}
            x2={x(hover)}
            y1={pad.top}
            y2={pad.top + plotH}
            stroke="var(--color-chart-text)"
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
                fill={item.steps ? stepColor(item.steps, value) : item.color}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
            ) : null;
          })}
      </svg>
      {legendItems.length > 0 && !inlineLegend && (
        <ChartLegend items={legendItems} />
      )}
      {children}
    </figure>
  );
};
