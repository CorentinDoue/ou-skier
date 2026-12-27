import {
  CLOUD_LAYER_LABEL,
  PRACTICES,
  SCORING,
  PRACTICE_LABEL,
  PRACTICE_SHORT,
  STATIONS_BY_ID,
  SURFACE_LABEL,
  parisDate,
  parisParts,
  skyOf,
  type BandDay,
  type BandId,
  type DayForecast,
  type DetailSeries,
  type PostDetail,
  type Practice,
  type Station,
  type StationDetail,
  massifOf,
} from '@ou-skier/shared';
import { Link, useParams, useSearch } from '@tanstack/react-router';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import {
  ChartLegend,
  SERIES,
  STICKY_LEFT,
  TimeChart,
  onHourlyAxis,
  type ChartSeries,
  gradientColor,
  type ChartZone,
  type ColorSteps,
} from '../components/charts';
import { SkyIcon } from '../components/icons';
import { WeatherStrip, type StripDay } from '../components/WeatherStrip';
import { hourSky } from '../hourSky';
import { FavoriteButton } from '../components/FavoriteButton';
import { Page, Waiting } from '../components/Page';
import { Verdict } from '../components/Verdict';
import { RadioTabs } from '../components/RadioTabs';
import {
  Blocks,
  LoadError,
  Loader,
  STATION_SKELETON,
} from '../components/states';
import {
  Conditions,
  ConfidenceTag,
  ScoreBadge,
  SlotStrip,
  WarningLine,
} from '../components/ui';
import { useForecast, useStationDetail } from '../data';
import { isWeekend, stationMoment } from '../moment';
import { usePrefs, type PracticeFilter } from '../prefs';
import { formatDay, formatShortDay, formatTemp, lineSafe } from '../format';
import { currentTime } from '../replay';
import { stationIntro } from '../seo';
import { useNow, useWideScreen } from '../hooks';
import type { StationView } from '../router';
import { FREEZE, RAIN, THAW, WIND } from '../weatherColors';
import { bandFor, whyOf } from '../why';
import { NowView } from './StationNow';

const BAND_LABEL: Record<BandId, string> = {
  high: 'Haut',
  low: 'Bas',
  nordic: 'Fond',
};
const BAND_ORDER: BandId[] = ['high', 'low', 'nordic'];

const BandLine = ({ id, band }: { id: BandId; band: BandDay }) => (
  <div className="tile px-3 py-2 text-xs">
    <p className="font-medium text-base-content">
      {BAND_LABEL[id]} · {band.altM} m · {SURFACE_LABEL[band.surface]}
    </p>
    <p className="mt-0.5">
      {band.depthCm !== null && `Hauteur ~${band.depthCm} cm · `}
      fraîche {Math.round(band.powderCm)} cm · 24 h +
      {Math.round(band.snow24hCm)} cm · 72 h +{Math.round(band.snow72hCm)} cm
      {band.rainDayMm >= 0.5 && ` · pluie ${band.rainDayMm} mm`}
      {band.drift >= 0.3 && ' · ventée'}
    </p>
    <p>
      Nuit {formatTemp(band.tMinNightC)} · jour {formatTemp(band.tMaxDayC)} ·
      rafales {band.gustMaxKmh} km/h · soleil {Math.round(band.sunFrac * 100)} %
      {band.freezingLevelM !== null && ` · iso 0° ${band.freezingLevelM} m`}
      {band.cloudLayer &&
        ` · ${CLOUD_LAYER_LABEL[band.cloudLayer].toLowerCase()}`}
    </p>
    <p>
      Météo {id === 'nordic' ? band.weather.nordic : band.weather.alpine}/100 ·
      meilleur créneau{' '}
      {(id === 'nordic' ? band.bestWindow.nordic : band.bestWindow.alpine).join(
        ' h–',
      )}{' '}
      h
    </p>
  </div>
);

const Card = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className="card bg-base-100 p-4 shadow-card text-sm">
    {title && <h2 className="card-heading mb-2">{title}</h2>}
    {children}
  </section>
);

const HOUR_MS = 3_600_000;
const toMs = (time: string): number => Date.parse(`${time}:00Z`);
const timeAt = (start: string, index: number): string =>
  new Date(toMs(start) + index * HOUR_MS).toISOString().slice(0, 16);
const hourLabel = (time: string): string =>
  `${formatDay(time.slice(0, 10))}, ${Number(time.slice(11, 13))} h`;

/** Indice de l'heure courante (heure de Paris) dans une série. */
const nowIndexOf = (series: DetailSeries): number => {
  const { date, hour } = parisParts(currentTime());
  const now = `${date}T${String(hour).padStart(2, '0')}:00`;
  return Math.round((toMs(now) - toMs(series.start)) / HOUR_MS);
};

/** Température : orange au-dessus de zéro (la neige se dégrade), bleu en dessous. */
const TEMP_STEPS: ColorSteps = [
  { from: -Infinity, color: FREEZE.line },
  { from: 0, color: THAW.line },
];
const TEMP_ZONES: ChartZone[] = [
  { to: 0, color: FREEZE.zone, swatch: FREEZE.line, label: 'gel' },
  { from: 0, color: THAW.zone, swatch: THAW.line, label: 'dégel' },
];

/** Intensité des chutes de neige (cm par heure), du flocon à la grosse chute. */
const SNOW_INTENSITY = gradientColor([
  [0.1, '#bfdbfe'],
  [1, '#3b82f6'],
  [3, '#1e3a8a'],
]);
const SNOW_LEGEND = [
  { color: SNOW_INTENSITY(0.2), label: 'faible (< 0,5 cm/h)' },
  { color: SNOW_INTENSITY(1), label: 'modérée (≈ 1 cm/h)' },
  { color: SNOW_INTENSITY(3), label: 'forte (> 2 cm/h)' },
];

/** Intensité de la pluie (mm par heure) : faible < 2, modérée 2–7, forte > 7. */
const RAIN_INTENSITY = gradientColor([
  [0.2, '#c4b5fd'],
  [2, '#7c5cf0'],
  [7, '#4c1d95'],
]);
const RAIN_LEGEND = [
  { color: RAIN_INTENSITY(0.5), label: 'faible (< 2 mm/h)' },
  { color: RAIN_INTENSITY(3), label: 'modérée (2–7 mm/h)' },
  { color: RAIN_INTENSITY(7), label: 'forte (> 7 mm/h)' },
];

/** Neige au sol : juste, correcte, abondante. */
const DEPTH_STEPS: ColorSteps = [
  { from: -Infinity, color: '#d97706' },
  { from: 30, color: '#0284c7' },
  { from: 100, color: '#1e3a8a' },
];
const DEPTH_ZONES: ChartZone[] = [
  { to: 30, color: '#fffbeb', swatch: '#d97706', label: '< 30 cm : juste' },
  {
    from: 30,
    to: 100,
    color: '#f0f9ff',
    swatch: '#0284c7',
    label: '30–100 cm',
  },
  {
    from: 100,
    color: '#e0f2fe',
    swatch: '#1e3a8a',
    label: '> 100 cm : abondant',
  },
];

/** Rafales : gêne à 40 km/h, puis seuils de fermeture des remontées du barème. */
const GUST = {
  windy: 40,
  warn: SCORING.liftWarnGustKmh,
  closed: SCORING.liftClosedGustKmh,
};
const GUST_STEPS: ColorSteps = [
  { from: -Infinity, color: WIND.calm.line },
  { from: GUST.windy, color: WIND.fresh.line },
  { from: GUST.warn, color: WIND.strong.line },
  { from: GUST.closed, color: WIND.storm.line },
];
const WIND_ZONES: ChartZone[] = [
  {
    to: GUST.windy,
    color: WIND.calm.zone,
    swatch: WIND.calm.line,
    label: 'calme',
  },
  {
    from: GUST.windy,
    to: GUST.warn,
    color: WIND.fresh.zone,
    swatch: WIND.fresh.line,
    label: 'venté',
  },
  {
    from: GUST.warn,
    to: GUST.closed,
    color: WIND.strong.zone,
    swatch: WIND.strong.line,
    label: `remontées menacées (> ${GUST.warn} km/h)`,
  },
  {
    from: GUST.closed,
    color: WIND.storm.zone,
    swatch: WIND.storm.line,
    label: `fermetures probables (> ${GUST.closed} km/h)`,
  },
];

/** Largeur des graphiques qui défilent, sous grand écran (px). */
const SCROLL_WIDTH_PX = 960;

const sum = (values: number[], from: number, to: number): number =>
  values.slice(from, to).reduce((total, value) => total + value, 0);

const SeriesCharts = ({
  detail,
  days,
  domain,
}: {
  detail: StationDetail;
  /** Étage skiable de la station, en fond du graphique des altitudes */
  domain?: { low: number; high: number };
  /** Jours passés puis à venir, pour le ciel et l'état de la neige du jour */
  days: { date: string; bands: Partial<Record<BandId, BandDay>> }[];
}) => {
  const available = BAND_ORDER.filter((id) => detail.series[id]);
  const [picked, setPicked] = useState<BandId>();
  const [hover, setHover] = useState<number | null>(null);
  // Défilement horizontal sur téléphone : largeur visible, et vue centrée
  // sur maintenant à l'ouverture et à chaque changement d'altitude.
  const scroller = useRef<HTMLDivElement>(null);
  const wide = useWideScreen();
  // Sous grand écran, graphiques sur une largeur fixe qui défile.
  const size = wide ? {} : { pixelWidth: SCROLL_WIDTH_PX };
  const [view, setView] = useState<number>();
  // Pleine largeur même en grand écran : aligné sur les libellés du bandeau
  // météo.
  const altitudeSize = wide ? { axisWidth: 120 } : size;
  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setView(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const element = scroller.current;
    const now = element?.querySelector('[data-now]');
    if (!element || !now || element.scrollWidth <= element.clientWidth) return;
    const x =
      now.getBoundingClientRect().left -
      element.getBoundingClientRect().left +
      element.scrollLeft;
    element.scrollLeft = x - element.clientWidth / 2;
  }, [picked, wide, view === undefined]);
  const band = picked ?? available[0];
  const series = band ? detail.series[band] : undefined;
  if (!band || !series) return null;

  const hours = series.tempC.length;
  const dayStarts = Array.from({ length: Math.ceil(hours / 24) }, (_, day) => ({
    index: day * 24,
    label: formatShortDay(timeAt(series.start, day * 24).slice(0, 10)),
  }));
  const shared = {
    hours,
    dayStarts,
    nowIndex: nowIndexOf(series),
    observedHours: series.observedHours,
    hover,
    onHover: setHover,
  };

  const layer = hover === null ? '' : series.cloudLayer[hover];
  const bandsByDate = new Map(days.map((day) => [day.date, day.bands]));
  const stripDays: StripDay[] = dayStarts.map(({ index, label }) => {
    const day = bandsByDate.get(timeAt(series.start, index).slice(0, 10))?.[
      band
    ];
    const snowCm = sum(series.snowCm, index, index + 24);
    const rainMm = sum(series.rainMm, index, index + 24);
    return {
      index,
      label,
      sky: day ? skyOf(day) : undefined,
      surface: day?.surface,
      snowCm,
      rainMm,
    };
  });

  const bulletinSteps = detail.massif?.weather ?? [];
  const iso0 = onHourlyAxis(
    series.start,
    hours,
    bulletinSteps.map((step) => ({ time: step.time, value: step.iso0M })),
  );
  const rainSnowLimit = onHourlyAxis(
    series.start,
    hours,
    bulletinSteps.map((step) => ({
      time: step.time,
      value: step.rainSnowLimitM,
    })),
  );
  // Au-delà du bulletin, l'isotherme 0 °C du modèle, jour par jour (midi).
  const lastBulletin = iso0.reduce<number>(
    (last, value, index) => (value === null ? last : index),
    -1,
  );
  // Toujours lu à la même tranche : l'altitude choisie, plus bas, ne change pas
  // ce graphique placé au-dessus du choix.
  const reference = available[0] ?? band;
  const modelIso0 = onHourlyAxis(
    series.start,
    hours,
    days.map((day) => ({
      time: `${day.date}T12:00`,
      value: day.bands[reference]?.freezingLevelM ?? undefined,
    })),
    24,
  ).map((value, index) => (index > lastBulletin ? value : null));
  const altitudeSeries: ChartSeries[] = [
    { label: 'Iso 0 °C', color: '#dc2626', values: iso0, kind: 'line' },
    {
      label: 'Iso 0 °C (modèle)',
      color: '#dc2626',
      values: modelIso0,
      kind: 'line',
      dashed: true,
    },
    {
      label: 'Pluie-neige',
      color: '#2563eb',
      values: rainSnowLimit,
      kind: 'line',
    },
  ];

  return (
    <Card title="Heure par heure">
      <div
        ref={scroller}
        className="overflow-x-auto overscroll-x-contain lg:overflow-visible"
        style={view ? ({ '--view': `${view}px` } as CSSProperties) : undefined}
      >
        <div
          className="grid gap-x-8 gap-y-5 lg:grid-cols-2"
          style={wide ? undefined : { width: SCROLL_WIDTH_PX }}
        >
          <div className="lg:col-span-2">
            <TimeChart
              {...shared}
              {...altitudeSize}
              title="Iso 0 °C et limite pluie-neige"
              unit="m"
              zones={
                domain
                  ? [
                      {
                        from: domain.low,
                        to: domain.high,
                        color: '#ecfdf5',
                        swatch: '#34d399',
                        label: `domaine skiable (${domain.low}–${domain.high} m)`,
                      },
                    ]
                  : undefined
              }
              series={altitudeSeries}
            >
              <p className={`mt-1 text-xs text-base-content/70 ${STICKY_LEFT}`}>
                Bulletin Météo-France du massif, toutes les six heures, puis
                l’isotherme 0 °C du modèle (pointillés). La limite pluie-neige
                n’est donnée que lorsqu’il précipite : sous elle, il neige.
              </p>
            </TimeChart>
          </div>
          <div className={`lg:col-span-2 ${STICKY_LEFT}`}>
            {available.length > 1 && (
              <div className="mb-2 max-w-md">
                <RadioTabs<BandId>
                  label="Altitude"
                  options={available.map((id) => ({
                    id,
                    label: `${BAND_LABEL[id]} ${detail.series[id]?.altM} m`,
                  }))}
                  value={band}
                  onChange={setPicked}
                />
              </div>
            )}
            <p className="mb-2 min-h-8 text-xs text-base-content/70">
              {hover === null
                ? 'Fond gris : passé corrigé par les relevés réels. Trait pointillé : maintenant. Touchez un graphique pour lire les valeurs.'
                : `${hourLabel(timeAt(series.start, hover))}${layer ? ` · ${CLOUD_LAYER_LABEL[layer].toLowerCase()}` : ''} · soleil ${series.sunPct[hover]} %`}
            </p>
          </div>
          <div className="lg:col-span-2">
            <WeatherStrip
              {...shared}
              hourSkies={series.tempC.map((_, index) => hourSky(series, index))}
              days={stripDays}
            />
          </div>
          <TimeChart
            {...shared}
            {...size}
            title="Température"
            unit="°C"
            includeZero
            zones={TEMP_ZONES}
            series={[
              {
                label: 'Température',
                color: SERIES.blue,
                values: series.tempC,
                kind: 'line',
                steps: TEMP_STEPS,
              },
            ]}
          />
          <TimeChart
            {...shared}
            {...size}
            title="Chutes de neige"
            unit="cm par heure"
            emptyLabel="Pas de chute de neige sur la période"
            series={[
              {
                label: 'Neige',
                color: SERIES.blue,
                values: series.snowCm,
                kind: 'bar',
                barColor: SNOW_INTENSITY,
              },
            ]}
          >
            <ChartLegend items={SNOW_LEGEND} />
          </TimeChart>
          <TimeChart
            {...shared}
            {...size}
            title="Neige au sol estimée"
            unit="cm"
            includeZero
            zones={DEPTH_ZONES}
            series={[
              {
                label: 'Totale',
                color: SERIES.blue,
                values: series.depthCm,
                kind: 'line',
                steps: DEPTH_STEPS,
              },
              {
                // Neige récente, sèche ou humide : la poudreuse seule ignorait
                // une chute tombée vers 0 °C sur un sol mouillé.
                label: 'Fraîche',
                color: SERIES.aqua,
                // Fichiers publiés avant l'ajout de freshCm : repli sur la poudreuse.
                values: series.freshCm ?? series.powderCm,
                kind: 'line',
              },
            ]}
          />
          <TimeChart
            {...shared}
            {...size}
            title="Vent"
            unit="km/h"
            includeZero
            zones={WIND_ZONES}
            series={[
              {
                label: 'Moyen',
                color: SERIES.gray,
                values: series.windKmh,
                kind: 'line',
              },
              {
                label: 'Rafales',
                color: WIND.strong.line,
                values: series.gustKmh,
                kind: 'line',
                steps: GUST_STEPS,
              },
            ]}
          />
          <TimeChart
            {...shared}
            {...size}
            title="Pluie"
            unit="mm par heure"
            emptyLabel="Pas de pluie sur la période"
            series={[
              {
                label: 'Pluie',
                color: RAIN,
                values: series.rainMm,
                kind: 'bar',
                barColor: RAIN_INTENSITY,
              },
            ]}
          >
            <ChartLegend items={RAIN_LEGEND} />
          </TimeChart>
        </div>
      </div>
    </Card>
  );
};

const PostTable = ({ post }: { post: PostDetail }) => (
  <div className="overflow-x-auto">
    <p className="mb-1 text-xs font-medium text-base-content">
      {post.name} · {post.altM} m
    </p>
    <table className="w-full text-left text-xs tabular-nums text-base-content">
      <thead className="text-base-content/70">
        <tr>
          <th className="py-1 pr-2 font-normal">Jour</th>
          <th className="py-1 pr-2 font-normal">Min / max</th>
          <th className="py-1 pr-2 font-normal">Précip.</th>
          <th className="py-1 pr-2 font-normal">Rafales</th>
          <th className="py-1 font-normal">Neige au sol</th>
        </tr>
      </thead>
      <tbody>
        {post.days.map((day) => (
          <tr key={day.date} className="border-t border-base-300">
            <td className="py-1 pr-2">{formatShortDay(day.date)}</td>
            <td className="py-1 pr-2">
              {day.tMinC === undefined || day.tMaxC === undefined
                ? '–'
                : `${formatTemp(day.tMinC)} / ${formatTemp(day.tMaxC)}`}
            </td>
            <td className="py-1 pr-2">
              {day.precipMm === undefined ? '–' : `${day.precipMm} mm`}
            </td>
            <td className="py-1 pr-2">
              {day.gustMaxKmh === undefined ? '–' : `${day.gustMaxKmh} km/h`}
            </td>
            <td className="py-1">
              {day.snowDepthCm === undefined ? '–' : `${day.snowDepthCm} cm`}
              {day.freshCm !== undefined && day.freshCm >= 2 && (
                <span className="font-semibold text-sky-700">
                  {' '}
                  +{day.freshCm}
                </span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

/** Détail des derniers jours et relevés bruts, replié sous les graphiques. */
const HistoryCard = ({ detail }: { detail: StationDetail }) => (
  <details className="collapse collapse-arrow bg-base-100 shadow-card text-sm">
    <summary className="collapse-title px-4 pr-12 font-semibold">
      Pour en savoir plus : derniers jours et relevés des postes
    </summary>
    <div className="collapse-content px-4">
      <ul className="divide-y divide-base-300">
        {detail.history.map((day) => {
          const band = bandFor(day);
          if (!band) return null;
          return (
            <li key={day.date} className="flex items-center gap-3 py-2">
              <SkyIcon kind={skyOf(band)} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-base-content">
                  {formatDay(day.date)} · {SURFACE_LABEL[band.surface]}
                </p>
                <Conditions band={band} showSky={false} />
                <p className="text-xs text-base-content/70">
                  +{Math.round(band.snow24hCm + band.snowDayCm)} cm de neige
                  {band.rainDayMm >= 0.5 && ` · pluie ${band.rainDayMm} mm`} ·
                  nuit {formatTemp(band.tMinNightC)} · rafales {band.gustMaxKmh}{' '}
                  km/h
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      {detail.posts.length > 0 && (
        <div className="mt-3 space-y-3 border-t border-base-300 pt-3">
          <p className="text-xs text-base-content/70">
            Relevés réels des postes Météo-France voisins :
          </p>
          {detail.posts.map((post) => (
            <PostTable key={post.name} post={post} />
          ))}
        </div>
      )}
    </div>
  </details>
);

/** Disciplines dans l'ordre habituel, la préférée en tête. */
const preferredFirst = (preferred: PracticeFilter): Practice[] =>
  [...PRACTICES].sort(
    (a, b) => Number(b === preferred) - Number(a === preferred),
  );

/**
 * Un jour à venir : l'essentiel et ses notes, le détail replié dessous. Les
 * notes sont à côté du titre repliable, pas dedans : ce sont des boutons.
 */
const DayBlock = ({
  station,
  day,
  preferred,
}: {
  station: Station;
  day: DayForecast;
  preferred: PracticeFilter;
}) => (
  <section
    className={`card bg-base-100 shadow-card ${isWeekend(day.date) ? 'border border-secondary/50' : ''}`}
  >
    {/* Sous 360 px, les notes passent sous le jour : côte à côte, elles
        élargiraient la page. */}
    <div className="flex items-center gap-3 px-4 pt-3 max-[22.5rem]:flex-wrap">
      <div className="min-w-0 flex-1 max-[22.5rem]:basis-full">
        <h2 className="text-sm font-medium">{formatDay(day.date)}</h2>
        <div className="mt-1">
          <Conditions
            band={bandFor(day, preferred === 'all' ? undefined : preferred)}
          />
        </div>
        <div className="mt-1 flex flex-wrap gap-1.5">
          <ConfidenceTag confidence={day.confidence} />
          {isWeekend(day.date) && <span className="tag">Week-end</span>}
        </div>
      </div>
      {preferredFirst(preferred).map((practice) => {
        const result = day.practices[practice];
        if (!result) return null;
        const isPreferred = practice === preferred;
        return (
          <div key={practice} className="flex flex-col items-center gap-1">
            <ScoreBadge
              score={result.score}
              size={isPreferred ? 'lg' : 'md'}
              why={whyOf(station, practice, day)}
            />
            <span
              className={`text-xs ${isPreferred ? 'font-semibold' : 'text-base-content/70'}`}
            >
              {PRACTICE_SHORT[practice]}
            </span>
          </div>
        );
      })}
    </div>
    <details className="collapse collapse-arrow">
      <summary className="collapse-title min-h-0 px-4 py-3 text-sm font-medium after:top-5!">
        Détail par altitude et par discipline
      </summary>
      <div className="collapse-content space-y-2 px-4">
        {BAND_ORDER.map((id) => {
          const band = day.bands[id];
          return band ? <BandLine key={id} id={id} band={band} /> : null;
        })}
        {PRACTICES.map((practice) => {
          const result = day.practices[practice];
          if (!result) return null;
          return (
            <div key={practice} className="text-xs text-base-content/70">
              <p>
                <span className="font-medium text-base-content">
                  {PRACTICE_LABEL[practice]} {result.score}
                </span>{' '}
                · neige {result.snowScore} · météo {result.weatherScore}
              </p>
              <SlotStrip station={station} day={day} practice={practice} />
              <WarningLine warnings={result.warnings} />
            </div>
          );
        })}
      </div>
    </details>
  </section>
);

const VIEWS: { id: StationView; label: string }[] = [
  { id: 'maintenant', label: 'Aujourd’hui' },
  { id: 'avenir', label: 'Prochains jours' },
  { id: 'evolution', label: 'Heure par heure' },
];

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="card bg-base-100 p-4 shadow-card text-sm">{children}</p>
);

/** Meilleur jour à venir pour chaque pratique de la station. */
const BestDays = ({
  station,
  days,
  preferred,
}: {
  station: Station;
  days: DayForecast[];
  preferred: PracticeFilter;
}) => {
  const best = preferredFirst(preferred).flatMap((practice) => {
    const [top] = days
      .flatMap((day) => {
        const result = day.practices[practice];
        return result ? [{ day, result }] : [];
      })
      .sort(
        (a, b) =>
          b.result.score - a.result.score ||
          a.day.date.localeCompare(b.day.date),
      );
    return top ? [{ practice, ...top }] : [];
  });
  if (best.length === 0) return null;
  return (
    <Card title="Meilleurs jours">
      <ul className="space-y-2">
        {best.map(({ practice, day, result }) => (
          <li key={practice} className="flex items-center gap-3">
            <ScoreBadge
              score={result.score}
              why={whyOf(station, practice, day)}
            />
            <div className="min-w-0 text-sm">
              <p className="font-medium">
                {PRACTICE_LABEL[practice]} · {formatDay(day.date).toLowerCase()}
              </p>
              <p className="text-xs text-base-content/70">
                {lineSafe(result.reasons.join('\u00a0· '))}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
};

export const StationPage = () => {
  const { id } = useParams({ from: '/station/$id' });
  const { v: view = 'maintenant', ...at } = useSearch({
    from: '/station/$id',
  });
  const query = useForecast();
  const forecast = query.data;
  const detailQuery = useStationDetail(id);
  const detail = detailQuery.data;
  const { practice: preferred } = usePrefs();
  const now = useNow();
  const station = STATIONS_BY_ID[id];
  const massif = massifOf(id);
  const title = station?.name ?? 'Station inconnue';
  const heading = lineSafe(title);
  // Un autre onglet commence sous les onglets, souvent au bas de l'écran :
  // ils remontent en haut, pour que le changement se voie.
  const tabs = useRef<HTMLElement>(null);
  const lastView = useRef(view);
  useEffect(() => {
    if (lastView.current === view) return;
    lastView.current = view;
    // Deux images plus tard : les graphiques du nouvel onglet ont pris leur
    // hauteur, la page est assez longue pour que les onglets montent.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const top = tabs.current?.getBoundingClientRect().top;
        if (top === undefined || (top >= 0 && top < window.innerHeight / 3)) {
          return;
        }
        tabs.current?.scrollIntoView({
          block: 'start',
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'auto'
            : 'smooth',
        });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [view]);

  if (!forecast) {
    return (
      <Waiting
        query={{
          isPending: query.isPending,
          // Les deux fichiers d'un coup : un seul « Réessayer » suffit.
          refetch: () => {
            void query.refetch();
            if (!detail) void detailQuery.refetch();
          },
        }}
        skeleton={STATION_SKELETON}
        title={title}
        heading={heading}
        back
        wide
      />
    );
  }

  const stationForecast = forecast.stations.find(
    (item) => item.stationId === id,
  );
  const days = stationForecast?.days;
  const notIntegrated = !days || days.length === 0;
  // Un fichier de la veille commence par un jour déjà passé.
  const today = parisDate(now);
  const upcoming = (days ?? []).filter((day) => day.date >= today);
  const shown = stationMoment(forecast, id, at, now);
  // Le détail arrive dans un second fichier : ses cartes attendent, ou disent
  // ce qui manque, sans retenir le reste de la fiche.
  const withoutDetail = detailQuery.isPending ? (
    <Loader label="Chargement du détail de la station…" className="space-y-3">
      <Blocks count={2} className="h-56" />
    </Loader>
  ) : (
    <LoadError
      message="Impossible de charger le détail de la station. Vérifiez votre connexion."
      onRetry={() => void detailQuery.refetch()}
    />
  );
  return (
    <Page
      title={title}
      heading={heading}
      back
      forecast={forecast}
      wide
      // Sans verdict, les onglets arrivent en premier : illisibles sur le ciel.
      under={Boolean(station && stationForecast && shown)}
      action={
        station && <FavoriteButton station={station} className="btn-masthead" />
      }
    >
      {station && stationForecast && shown && (
        <Verdict
          station={station}
          stationForecast={stationForecast}
          when={shown.when}
          day={shown.day}
          view={view}
          today={today}
          now={now}
        />
      )}
      <nav
        ref={tabs}
        aria-label="Vues de la station"
        className="tabs tabs-border"
      >
        {VIEWS.map((item) => (
          <Link
            key={item.id}
            to="/station/$id"
            params={{ id }}
            // Le moment reste le même d'un onglet à l'autre.
            search={{
              ...at,
              ...(item.id === 'maintenant' ? {} : { v: item.id }),
            }}
            replace
            resetScroll={false}
            activeOptions={{ exact: true }}
            aria-current={item.id === view ? 'page' : undefined}
            className="tab flex-1 px-1 font-medium whitespace-nowrap text-base-content/70 sm:flex-none sm:px-4"
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {notIntegrated && <Empty>Cette station n’est pas encore intégrée.</Empty>}

      {view === 'maintenant' && !notIntegrated && (
        <NowView
          stationForecast={stationForecast}
          detail={detail}
          forecast={forecast}
          withoutDetail={withoutDetail}
          avalancheFirst={preferred === 'powder'}
        />
      )}

      {view === 'maintenant' && station && (
        <section className="card space-y-2 bg-base-100 p-4 text-sm shadow-card">
          <h2 className="card-heading">Skier {station.at}</h2>
          <p>{stationIntro(station)}</p>
          {massif && (
            <Link
              to="/massif/$id"
              params={{ id: massif.id }}
              className="link self-start"
            >
              Où skier {massif.at}
            </Link>
          )}
        </section>
      )}

      {view === 'evolution' &&
        !notIntegrated &&
        (detail ? (
          <div className="space-y-3">
            <SeriesCharts
              detail={detail}
              days={[...detail.history, ...(days ?? [])]}
              domain={station?.alt}
            />
            {detail.history.length > 0 && <HistoryCard detail={detail} />}
          </div>
        ) : (
          withoutDetail
        ))}

      {view === 'avenir' && !notIntegrated && station && (
        <>
          <BestDays station={station} days={upcoming} preferred={preferred} />
          <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
            {upcoming.map((day) => (
              <DayBlock
                key={day.date}
                station={station}
                day={day}
                preferred={preferred}
              />
            ))}
          </div>
        </>
      )}
    </Page>
  );
};
