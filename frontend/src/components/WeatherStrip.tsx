import type { SkyKind, Surface } from '@ou-skier/shared';
import type { ReactNode } from 'react';
import { HOUR_SKY_LABEL, type HourSky } from '../hourSky';
import { RAIN, SNOWFALL } from '../weatherColors';
import { ChartLegend, STICKY_LEFT } from './charts';
import { SkyIcon } from './icons';

/** Couleur d'une heure selon son ciel : du jaune soleil au gris des nuages. */
export const SKY_COLOR: Record<HourSky, string> = {
  sun: '#facc15',
  partly: '#fde68a',
  above: '#fef3c7',
  cloud: '#cbd5e1',
  fog: '#64748b',
  snow: SNOWFALL,
  rain: RAIN,
  night: '#1e293b',
};

/** Neige du jour, en court, avec sa couleur. */
const SURFACE: Record<
  Surface,
  { label: string; background: string; color: string }
> = {
  powder: { label: 'Poudreuse', background: '#0369a1', color: '#ffffff' },
  freshPacked: { label: 'Fraîche', background: '#bae6fd', color: '#082f49' },
  packed: { label: 'Tassée', background: '#e2e8f0', color: '#1e293b' },
  spring: { label: 'Transformée', background: '#fde68a', color: '#451a03' },
  hard: { label: 'Regelée', background: '#cbd5e1', color: '#0f172a' },
  wet: { label: 'Humide', background: '#fed7aa', color: '#431407' },
  rain: { label: 'Pluie', background: '#ddd6fe', color: '#2e1065' },
};

export interface StripDay {
  /** Indice de l'heure 0 du jour dans la série */
  index: number;
  /** Libellé du jour (« lun. 14 ») */
  label: string;
  sky?: SkyKind;
  surface?: Surface;
  snowCm: number;
  rainMm: number;
}

/** Le bandeau en une phrase : cumuls, et ciel le plus fréquent hors nuit. */
export const stripSummary = (
  days: Pick<StripDay, 'snowCm' | 'rainMm'>[],
  hourSkies: HourSky[],
): string => {
  const total = (pick: 'snowCm' | 'rainMm'): number =>
    Math.round(days.reduce((sum, day) => sum + day[pick], 0));
  const counts = new Map<HourSky, number>();
  for (const sky of hourSkies) {
    if (sky !== 'night') counts.set(sky, (counts.get(sky) ?? 0) + 1);
  }
  const [main] = [...counts].sort((a, b) => b[1] - a[1]);
  return `Météo : ${total('snowCm')} cm de neige et ${total('rainMm')} mm de pluie sur la période${
    main
      ? `, ciel le plus fréquent : ${HOUR_SKY_LABEL[main[0]].toLowerCase()}`
      : ''
  }.`;
};

/** Lignes du bandeau : libellé et hauteur, identiques pour chaque jour. */
const ROWS = {
  date: 'h-5',
  sky: 'h-8',
  snow: 'h-5',
  rain: 'h-5',

  surface: 'h-6',
  hourly: 'h-5',
} as const;

/**
 * Place des libellés à gauche en grand écran (`w-28` et l'écart) : les
 * graphiques d'en dessous prennent la même marge.
 */
export const STRIP_LABELS_PX = 120;

/** Libellé d'une ligne, en court sous grand écran (colonne étroite). */
const Label = ({
  row,
  children,
  short,
}: {
  row: keyof typeof ROWS;
  children: string;
  short?: string;
}) => (
  <div
    className={`${ROWS[row]} flex items-center text-xs leading-tight text-base-content/70`}
  >
    <span className="lg:hidden">{short ?? children}</span>
    <span className="hidden lg:inline">{children}</span>
  </div>
);

const Dash = () => <span className="text-base-content/70">–</span>;

/**
 * Météo sur toute la largeur : une ligne par information (ciel du jour, neige
 * tombée, pluie, état de la neige, ciel heure par heure), chacune toujours
 * présente pour que les jours restent alignés.
 */
export const WeatherStrip = ({
  hours,
  hourSkies,
  days,
  nowIndex,
  observedHours,
  hover,
  onHover,
}: {
  hours: number;

  hourSkies: HourSky[];
  days: StripDay[];
  nowIndex: number;
  observedHours: number;
  hover: number | null;
  onHover: (index: number | null) => void;
}) => {
  const pct = (index: number): string => `${(100 * index) / hours}%`;
  const locate = (clientX: number, target: HTMLElement): void => {
    const box = target.getBoundingClientRect();
    const index = Math.floor(((clientX - box.left) / box.width) * hours);
    onHover(Math.min(hours - 1, Math.max(0, index)));
  };
  const used = new Set(hourSkies);
  const cell = (day: StripDay, row: keyof typeof ROWS, content: ReactNode) => (
    <div
      key={day.index}
      className={`absolute top-0 flex items-center justify-center overflow-hidden px-0.5 ${ROWS[row]}`}
      style={{
        left: pct(day.index),
        width: pct(Math.min(24, hours - day.index)),
      }}
    >
      {content}
    </div>
  );
  const row = (
    name: keyof typeof ROWS,
    render: (day: StripDay) => ReactNode,
  ) => (
    <div className={`relative ${ROWS[name]}`}>
      {days.map((day) => cell(day, name, render(day)))}
    </div>
  );
  return (
    // daisyUI met en ligne et rogne les `figure` d'une carte, pour y loger des
    // images : un graphique garde sa mise en page et ses libellés collants.
    <figure className="block overflow-visible rounded-none">
      <figcaption className={`flex justify-between text-xs ${STICKY_LEFT}`}>
        <span className="font-medium text-base-content">
          <span aria-hidden>Météo</span>
          <span className="sr-only">{stripSummary(days, hourSkies)}</span>
        </span>
        {hover !== null && hourSkies[hover] && (
          <span className="text-base-content/70">
            {HOUR_SKY_LABEL[hourSkies[hover]]}
          </span>
        )}
      </figcaption>
      <div className="mt-1 flex gap-2">
        <div className="sticky left-0 z-10 w-16 shrink-0 whitespace-nowrap bg-base-100 lg:static lg:w-28">
          <Label row="date">{''}</Label>
          <Label row="sky" short="Ciel">
            Ciel du jour
          </Label>
          <Label row="snow" short="Neige">
            Neige tombée
          </Label>
          <Label row="rain">Pluie</Label>
          <Label row="surface" short="Qualité">
            Qualité de la neige
          </Label>
          <Label row="hourly" short="Par heure">
            Ciel heure par heure
          </Label>
        </div>
        <div
          className="relative min-w-0 flex-1 touch-manipulation select-none"
          onPointerMove={(event) => locate(event.clientX, event.currentTarget)}
          onPointerDown={(event) => locate(event.clientX, event.currentTarget)}
          onPointerLeave={() => onHover(null)}
        >
          {/* Passé corrigé par les relevés : fond grisé sur toute la hauteur */}
          {observedHours > 0 && (
            <div
              className="absolute inset-y-0 left-0 rounded-l bg-base-200"
              style={{ width: pct(Math.min(hours, observedHours)) }}
            />
          )}
          {days.map((day) =>
            day.index > 0 ? (
              <div
                key={day.index}
                className="absolute inset-y-0 w-px bg-base-300"
                style={{ left: pct(day.index) }}
              />
            ) : null,
          )}
          <div className="relative">
            {row('date', (day) => (
              <span className="truncate text-xs text-base-content/70">
                {day.label}
              </span>
            ))}
            {row('sky', (day) =>
              day.sky ? <SkyIcon kind={day.sky} size={22} /> : <Dash />,
            )}
            {row('snow', (day) =>
              day.snowCm >= 1 ? (
                <span className="truncate text-xs font-semibold tabular-nums text-secondary">
                  {`+${Math.round(day.snowCm)} cm`}
                </span>
              ) : (
                <Dash />
              ),
            )}
            {row('rain', (day) =>
              day.rainMm >= 1 ? (
                <span className="truncate text-xs font-semibold tabular-nums text-violet-700">
                  {`${Math.round(day.rainMm)} mm`}
                </span>
              ) : (
                <Dash />
              ),
            )}
            {row('surface', (day) =>
              day.surface ? (
                <span
                  className="max-w-full truncate rounded px-1 text-center text-xs leading-4"
                  style={{
                    background: SURFACE[day.surface].background,
                    color: SURFACE[day.surface].color,
                  }}
                >
                  {SURFACE[day.surface].label}
                </span>
              ) : (
                <Dash />
              ),
            )}
            <div className={`flex items-center ${ROWS.hourly}`}>
              <div className="flex h-4 w-full overflow-hidden rounded">
                {hourSkies.map((sky, index) => (
                  <div
                    key={index}
                    className="h-full flex-1"
                    style={{ background: SKY_COLOR[sky] }}
                  />
                ))}
              </div>
            </div>
          </div>
          {/* Maintenant et survol : sur toute la hauteur */}
          {nowIndex >= 0 && nowIndex < hours && (
            <div
              data-now
              className="pointer-events-none absolute inset-y-0 border-l-[1.5px] border-dashed border-primary"
              style={{ left: pct(nowIndex) }}
            />
          )}
          {hover !== null && (
            <div
              className="pointer-events-none absolute inset-y-0 w-px bg-chart-text"
              style={{ left: pct(hover + 0.5) }}
            />
          )}
        </div>
      </div>
      <ChartLegend
        items={(Object.keys(SKY_COLOR) as HourSky[])
          .filter((sky) => used.has(sky))
          .map((sky) => ({
            color: SKY_COLOR[sky],
            label: HOUR_SKY_LABEL[sky],
          }))}
      />
    </figure>
  );
};
