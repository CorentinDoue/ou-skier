import { SKY_LABEL, type SkyKind, type Surface } from '@ski-planner/shared';
import { PLOT_INSET, ChartLegend } from './charts';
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
const SURFACE: Record<Surface, { label: string; className: string }> = {
  powder: { label: 'Poudreuse', className: 'bg-sky-600 text-white' },
  freshPacked: { label: 'Fraîche', className: 'bg-sky-200 text-sky-950' },
  packed: { label: 'Tassée', className: 'bg-slate-200 text-slate-800' },
  spring: { label: 'Transformée', className: 'bg-amber-200 text-amber-950' },
  hard: { label: 'Regelée', className: 'bg-violet-200 text-violet-950' },
  wet: { label: 'Humide', className: 'bg-orange-200 text-orange-950' },
  rain: { label: 'Pluie', className: 'bg-red-200 text-red-950' },
};

export interface StripDay {
  /** Indice de l'heure 0 du jour dans la série */
  index: number;
  sky?: SkyKind;
  surface?: Surface;
  snowCm: number;
  rainMm: number;
}

/**
 * Météo sur l'axe des graphiques : pour chaque jour, son ciel, la neige
 * tombée et l'état de la neige ; dessous, le ciel heure par heure.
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
  const used = [...new Set(hourSkies)];
  return (
    <figure>
      <figcaption className="flex justify-between text-xs">
        <span className="font-medium text-slate-900">Météo</span>
        {hover !== null && hourSkies[hover] && (
          <span className="text-slate-600">{SKY_LABEL[hourSkies[hover]]}</span>
        )}
      </figcaption>
      <div
        className="relative mt-1 touch-pan-y select-none"
        style={{
          marginLeft: `${PLOT_INSET.left}%`,
          marginRight: `${PLOT_INSET.right}%`,
        }}
        onPointerMove={(event) => locate(event.clientX, event.currentTarget)}
        onPointerDown={(event) => locate(event.clientX, event.currentTarget)}
        onPointerLeave={() => onHover(null)}
      >
        {/* Un résumé par jour */}
        <div className="relative h-[4.5rem]">
          {days.map((day) => (
            <div
              key={day.index}
              className="absolute top-0 flex flex-col items-center gap-0.5 overflow-hidden px-0.5 text-center"
              style={{
                left: pct(day.index),
                width: pct(Math.min(24, hours - day.index)),
              }}
            >
              {day.sky ? (
                <SkyIcon kind={day.sky} size={22} />
              ) : (
                <span className="h-[22px]" />
              )}
              <span
                className={`text-[11px] font-semibold tabular-nums leading-none ${day.snowCm >= 1 ? 'text-blue-700' : 'text-slate-300'}`}
              >
                {day.snowCm >= 1 ? `+${Math.round(day.snowCm)} cm` : '–'}
              </span>
              {day.rainMm >= 1 && (
                <span className="text-[10px] font-medium leading-none text-orange-600">
                  pluie {Math.round(day.rainMm)} mm
                </span>
              )}
              {day.surface && (
                <span
                  className={`max-w-full truncate rounded px-1 text-[10px] leading-4 ${SURFACE[day.surface].className}`}
                  title={SURFACE[day.surface].label}
                >
                  {SURFACE[day.surface].label}
                </span>
              )}
            </div>
          ))}
        </div>
        {/* Le ciel heure par heure */}
        <div className="relative flex h-4 overflow-hidden rounded">
          {hourSkies.map((sky, index) => (
            <div
              key={index}
              className="h-full flex-1"
              style={{ background: SKY_COLOR[sky] }}
            />
          ))}
          {observedHours > 0 && (
            <div
              className="absolute inset-y-0 left-0 bg-slate-900/10"
              style={{ width: pct(Math.min(hours, observedHours)) }}
            />
          )}
          {days.map((day) =>
            day.index > 0 ? (
              <div
                key={day.index}
                className="absolute inset-y-0 w-px bg-white"
                style={{ left: pct(day.index) }}
              />
            ) : null,
          )}
          {nowIndex >= 0 && nowIndex < hours && (
            <div
              className="absolute inset-y-0 border-l border-dashed border-night"
              style={{ left: pct(nowIndex) }}
            />
          )}
          {hover !== null && (
            <div
              className="absolute inset-y-0 w-px bg-slate-700"
              style={{ left: pct(hover + 0.5) }}
            />
          )}
        </div>
      </div>
      <ChartLegend
        items={(Object.keys(SKY_COLOR) as SkyKind[])
          .filter((sky) => used.includes(sky))
          .map((sky) => ({ color: SKY_COLOR[sky], label: SKY_LABEL[sky] }))}
      />
    </figure>
  );
};
