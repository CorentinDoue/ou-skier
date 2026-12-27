import type { SeasonBand } from '@ou-skier/shared';
import {
  PERIOD_LABEL,
  type PeriodKind,
  type SeasonPeriod,
} from '../seasonPeriods';
import { RAIN, SNOWFALL } from '../weatherColors';
import { ChartLegend } from './charts';

/** Neige et pluie comme dans « Heure par heure ». */
export const PERIOD_COLOR: Record<PeriodKind, string> = {
  snow: SNOWFALL,
  rain: RAIN,
  warm: '#f97316',
  cold: '#dbeafe',
};
const KINDS = Object.keys(PERIOD_COLOR) as PeriodKind[];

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
 * mois avec ses cumuls, et une bande qui résume la saison en périodes.
 */
export const SeasonStrip = ({
  band,
  periods,
  months,
  hover,
  onHover,
}: {
  band: SeasonBand;
  periods: SeasonPeriod[];
  months: StripMonth[];
  hover: number | null;
  onHover: (index: number | null) => void;
}) => {
  const count = band.snowCm.length;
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
  const cells = months.map((month, at) => ({
    ...month,
    end: months[at + 1]?.index ?? count,
  }));
  return (
    <figure className="block overflow-visible rounded-none">
      <figcaption className="sr-only">
        {`Frise de la saison : ${periods.map(({ kind }) => PERIOD_LABEL[kind].toLowerCase()).join(', ')}.`}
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
            <span className="lg:hidden">Résumé</span>
            <span className="hidden lg:inline">En résumé</span>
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
              {periods.map(({ kind, from, to }) => (
                <div
                  key={from}
                  className="h-full"
                  style={{
                    width: pct(to - from + 1),
                    background: PERIOD_COLOR[kind],
                  }}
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
        items={KINDS.filter((kind) =>
          periods.some((period) => period.kind === kind),
        ).map((kind) => ({
          color: PERIOD_COLOR[kind],
          label: PERIOD_LABEL[kind],
        }))}
      />
    </figure>
  );
};
