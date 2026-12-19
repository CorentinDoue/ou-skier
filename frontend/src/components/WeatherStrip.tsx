import { SKY_LABEL, type SkyKind, type Surface } from '@ski-planner/shared';
import type { ReactNode } from 'react';
import { ChartLegend } from './charts';
import { SkyIcon } from './icons';

/** Couleur d'une heure selon son ciel : du jaune soleil au gris des nuages. */
export const SKY_COLOR: Record<SkyKind, string> = {
  sun: '#facc15',
  partly: '#fde68a',
  above: '#fef3c7',
  cloud: '#cbd5e1',
  fog: '#64748b',
  snow: '#3b82f6',
  rain: '#f97316',
};

/** Neige du jour, en court, avec sa couleur. */
const SURFACE: Record<
  Surface,
  { label: string; background: string; color: string }
> = {
  powder: { label: 'Poudreuse', background: '#0284c7', color: '#ffffff' },
  freshPacked: { label: 'Fraîche', background: '#bae6fd', color: '#082f49' },
  packed: { label: 'Tassée', background: '#e2e8f0', color: '#1e293b' },
  spring: { label: 'Transformée', background: '#fde68a', color: '#451a03' },
  hard: { label: 'Regelée', background: '#ddd6fe', color: '#2e1065' },
  wet: { label: 'Humide', background: '#fed7aa', color: '#431407' },
  rain: { label: 'Pluie', background: '#fecaca', color: '#450a0a' },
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
  /** Limite pluie-neige du jour (m), s'il précipite */
  rainSnow?: { altM: number; source: 'bulletin' | 'model' };
}

/** Lignes du bandeau : libellé et hauteur, identiques pour chaque jour. */
const ROWS = {
  date: 'h-5',
  sky: 'h-8',
  snow: 'h-5',
  rain: 'h-5',
  limit: 'h-5',
  surface: 'h-6',
  hourly: 'h-5',
} as const;

/** Libellé d'une ligne, en court sur téléphone. */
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
    className={`${ROWS[row]} flex items-center text-[11px] leading-tight text-slate-500`}
  >
    <span className="sm:hidden">{short ?? children}</span>
    <span className="hidden sm:inline">{children}</span>
  </div>
);

/** Court sur téléphone, complet au-delà. */
const Both = ({ short, long }: { short: string; long: string }) => (
  <>
    <span className="sm:hidden">{short}</span>
    <span className="hidden sm:inline">{long}</span>
  </>
);

/**
 * Écart usuel entre l'isotherme 0 °C et la limite pluie-neige : la neige
 * tombe encore quelques centaines de mètres sous l'isotherme en fondant.
 */
export const RAIN_SNOW_BELOW_ISO0_M = 300;

const Dash = () => <span className="text-slate-300">–</span>;

/**
 * Météo sur toute la largeur : une ligne par information (ciel du jour, neige
 * tombée, pluie, état de la neige, ciel heure par heure), chacune toujours
 * présente pour que les jours restent alignés.
 */
export const WeatherStrip = ({
  hours,
  altM,
  hourSkies,
  days,
  nowIndex,
  observedHours,
  hover,
  onHover,
}: {
  hours: number;
  /** Altitude de la série : la pluie tombe là si la limite est au-dessus */
  altM: number;
  hourSkies: SkyKind[];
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
    <figure>
      <figcaption className="flex justify-between text-xs">
        <span className="font-medium text-slate-900">Météo</span>
        {hover !== null && hourSkies[hover] && (
          <span className="text-slate-600">{SKY_LABEL[hourSkies[hover]]}</span>
        )}
      </figcaption>
      <div className="mt-1 flex gap-2">
        <div className="w-16 shrink-0 whitespace-nowrap sm:w-28">
          <Label row="date">{''}</Label>
          <Label row="sky" short="Ciel">
            Ciel du jour
          </Label>
          <Label row="snow" short="Neige">
            Neige tombée
          </Label>
          <Label row="rain">Pluie</Label>
          <Label row="limit" short="Pluie/neige">
            Limite pluie-neige
          </Label>
          <Label row="surface" short="Qualité">
            Qualité de la neige
          </Label>
          <Label row="hourly" short="Par heure">
            Ciel heure par heure
          </Label>
        </div>
        <div
          className="relative min-w-0 flex-1 touch-pan-y select-none"
          onPointerMove={(event) => locate(event.clientX, event.currentTarget)}
          onPointerDown={(event) => locate(event.clientX, event.currentTarget)}
          onPointerLeave={() => onHover(null)}
        >
          {/* Passé corrigé par les relevés : fond grisé sur toute la hauteur */}
          {observedHours > 0 && (
            <div
              className="absolute inset-y-0 left-0 rounded-l bg-slate-100"
              style={{ width: pct(Math.min(hours, observedHours)) }}
            />
          )}
          {days.map((day) =>
            day.index > 0 ? (
              <div
                key={day.index}
                className="absolute inset-y-0 w-px bg-slate-200"
                style={{ left: pct(day.index) }}
              />
            ) : null,
          )}
          <div className="relative">
            {row('date', (day) => (
              <span className="truncate text-[11px] text-slate-500">
                <Both short={day.label.replace(/^\D+/, '')} long={day.label} />
              </span>
            ))}
            {row('sky', (day) =>
              day.sky ? <SkyIcon kind={day.sky} size={22} /> : <Dash />,
            )}
            {row('snow', (day) =>
              day.snowCm >= 1 ? (
                <span className="truncate text-[11px] font-semibold tabular-nums text-blue-700">
                  <Both
                    short={`+${Math.round(day.snowCm)}`}
                    long={`+${Math.round(day.snowCm)} cm`}
                  />
                </span>
              ) : (
                <Dash />
              ),
            )}
            {row('rain', (day) =>
              day.rainMm >= 1 ? (
                <span className="truncate text-[11px] font-semibold tabular-nums text-orange-600">
                  <Both
                    short={`${Math.round(day.rainMm)}`}
                    long={`${Math.round(day.rainMm)} mm`}
                  />
                </span>
              ) : (
                <Dash />
              ),
            )}
            {row('limit', (day) => {
              const limit = day.rainSnow;
              if (!limit) return <Dash />;
              const approx = limit.source === 'model' ? '≈ ' : '';
              return (
                <span
                  className={`truncate text-[10px] font-semibold tabular-nums sm:text-[11px] ${limit.altM > altM ? 'text-red-600' : 'text-blue-700'} ${approx ? 'italic opacity-75' : ''}`}
                  title={
                    limit.source === 'bulletin'
                      ? `Limite pluie-neige ${limit.altM} m (bulletin Météo-France)`
                      : `Limite pluie-neige ≈ ${limit.altM} m (estimée : isotherme 0 °C du modèle moins ${RAIN_SNOW_BELOW_ISO0_M} m)`
                  }
                >
                  <Both
                    short={(limit.altM / 1000).toFixed(1).replace('.', ',')}
                    long={`${approx}${limit.altM} m`}
                  />
                </span>
              );
            })}
            {row('surface', (day) =>
              day.surface ? (
                <span
                  className="h-3 w-full max-w-full truncate rounded text-center text-[10px] leading-4 sm:h-auto sm:w-auto sm:px-1"
                  style={{
                    background: SURFACE[day.surface].background,
                    color: SURFACE[day.surface].color,
                  }}
                  title={SURFACE[day.surface].label}
                >
                  <span className="hidden sm:inline">
                    {SURFACE[day.surface].label}
                  </span>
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
              className="pointer-events-none absolute inset-y-0 border-l-[1.5px] border-dashed border-night"
              style={{ left: pct(nowIndex) }}
            />
          )}
          {hover !== null && (
            <div
              className="pointer-events-none absolute inset-y-0 w-px bg-slate-700"
              style={{ left: pct(hover + 0.5) }}
            />
          )}
        </div>
      </div>
      <ChartLegend
        items={(Object.keys(SKY_COLOR) as SkyKind[])
          .filter((sky) => used.has(sky))
          .map((sky) => ({ color: SKY_COLOR[sky], label: SKY_LABEL[sky] }))}
      />
      <p className="mt-1 text-[11px] text-slate-600">
        <span className="sm:hidden">Pluie/neige : limite en km. </span>
        Limite pluie-neige du bulletin Météo-France, sinon estimée (
        <span className="italic">≈, en italique</span>) ;{' '}
        <span className="font-semibold text-red-600">en rouge</span> quand elle
        passe au-dessus de {altM} m : il pleut à cette altitude.
      </p>
      <div className="sm:hidden">
        <ChartLegend
          items={(Object.keys(SURFACE) as Surface[])
            .filter((surface) => days.some((day) => day.surface === surface))
            .map((surface) => ({
              color: SURFACE[surface].background,
              label: SURFACE[surface].label,
            }))}
        />
      </div>
    </figure>
  );
};
