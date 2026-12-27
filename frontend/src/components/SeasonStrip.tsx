import type { SeasonBand } from '@ou-skier/shared';
import { SEASON_DAY_LABEL, seasonDay, type SeasonDayKind } from '../seasonDay';
import { RAIN, SNOWFALL } from '../weatherColors';
import { ChartLegend } from './charts';

/** Neige et pluie comme dans « Heure par heure » ; du froid au doux ensuite. */
export const DAY_COLOR: Record<SeasonDayKind, string> = {
  snow: SNOWFALL,
  rain: RAIN,
  thaw: '#f97316',
  mild: '#fed7aa',
  frost: '#dbeafe',
  unknown: '#94a3b8',
};
const KINDS = Object.keys(DAY_COLOR) as SeasonDayKind[];

export interface StripMonth {
  /** Indice du premier jour du mois dans la saison */
  index: number;
  label: string;
}

/** Une ligne : son libellé (court sur téléphone), et un chiffre par mois. */
interface Row {
  label: string;
  short: string;
  className: string;
  value: (from: number, to: number) => number;
}

const total = (values: (number | null)[], from: number, to: number): number =>
  Math.round(
    values
      .slice(from, to)
      .reduce<number>((sum, value) => sum + (value ?? 0), 0),
  );

/**
 * La saison en une frise, sur le modèle de `WeatherStrip` : une colonne par
 * mois avec ses cumuls, et une bande où chaque jour a sa couleur.
 */
export const SeasonStrip = ({
  band,
  months,
  hover,
  onHover,
}: {
  band: SeasonBand;
  months: StripMonth[];
  hover: number | null;
  onHover: (index: number | null) => void;
}) => {
  const count = band.snowCm.length;
  const kinds = Array.from({ length: count }, (_, i) => seasonDay(band, i));
  const pct = (days: number): string => `${(100 * days) / count}%`;
  const locate = (clientX: number, target: HTMLElement): void => {
    const box = target.getBoundingClientRect();
    const index = Math.floor(((clientX - box.left) / box.width) * count);
    onHover(Math.min(count - 1, Math.max(0, index)));
  };
  const rows: Row[] = [
    {
      label: 'Neige tombée (cm)',
      short: 'Neige cm',
      className: 'text-secondary',
      value: (from, to) => total(band.snowCm, from, to),
    },
    {
      label: 'Pluie (mm)',
      short: 'Pluie mm',
      className: 'text-violet-700',
      value: (from, to) => total(band.rainMm, from, to),
    },
    {
      label: 'Jours sans gel',
      short: 'Sans gel',
      className: 'text-base-content',
      value: (from, to) =>
        band.tMinC.slice(from, to).filter((min) => min !== null && min > 0)
          .length,
    },
  ];
  const days = (kind: SeasonDayKind): number =>
    kinds.filter((item) => item === kind).length;
  const cells = months.map((month, at) => ({
    ...month,
    end: months[at + 1]?.index ?? count,
  }));
  return (
    <figure className="block overflow-visible rounded-none">
      <figcaption className="sr-only">
        {`Frise de la saison : ${days('snow')} jours de neige, ${days('rain')} jours de pluie, ${days('thaw')} jours sans gel ni précipitations.`}
      </figcaption>
      <div className="flex gap-2">
        <div className="w-14 shrink-0 whitespace-nowrap text-xs text-base-content/70 lg:w-28">
          <div className="h-5" />
          {rows.map((row) => (
            <div key={row.label} className="flex h-5 items-center">
              <span className="lg:hidden">{row.short}</span>
              <span className="hidden lg:inline">{row.label}</span>
            </div>
          ))}
          <div className="flex h-9 items-center">
            <span className="lg:hidden">Par jour</span>
            <span className="hidden lg:inline">Jour par jour</span>
          </div>
        </div>
        <div
          className="relative min-w-0 flex-1 touch-manipulation select-none"
          onPointerMove={(event) => locate(event.clientX, event.currentTarget)}
          onPointerDown={(event) => locate(event.clientX, event.currentTarget)}
          onPointerLeave={() => onHover(null)}
        >
          <div className="flex">
            {cells.map((month, at) => (
              <div
                key={month.index}
                className={`overflow-hidden text-center text-xs tabular-nums ${at > 0 ? 'border-l border-base-300' : ''}`}
                style={{ width: pct(month.end - month.index) }}
              >
                <div className="h-5 whitespace-nowrap text-base-content/70">
                  {month.label}
                </div>
                {rows.map((row) => {
                  const value = row.value(month.index, month.end);
                  // Un mois à peine entamé n'a pas la place d'un chiffre.
                  const shown = month.label !== '' && value > 0;
                  return (
                    <div
                      key={row.label}
                      className={`h-5 leading-5 ${shown ? `font-semibold ${row.className}` : 'text-base-content/70'}`}
                    >
                      {shown ? value : month.label && '–'}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="flex h-9 items-center">
            <div className="flex h-7 w-full overflow-hidden rounded">
              {kinds.map((kind, index) => (
                <div
                  key={index}
                  className="h-full flex-1"
                  style={{ background: DAY_COLOR[kind] }}
                />
              ))}
            </div>
          </div>
          {hover !== null && (
            <div
              className="pointer-events-none absolute inset-y-0 w-px bg-chart-text"
              style={{ left: pct(hover + 0.5) }}
            />
          )}
        </div>
      </div>
      <ChartLegend
        items={KINDS.filter((kind) => kinds.includes(kind)).map((kind) => ({
          color: DAY_COLOR[kind],
          label: SEASON_DAY_LABEL[kind],
        }))}
      />
    </figure>
  );
};
