import {
  CLOUD_LAYER_LABEL,
  PRACTICES,
  SCORING,
  PRACTICE_LABEL,
  PRACTICE_SHORT,
  STATIONS_BY_ID,
  SURFACE_LABEL,
  parisParts,
  skyOf,
  type BandDay,
  type BandId,
  type DayForecast,
  type DetailSeries,
  type PostDetail,
  type Station,
  type StationDetail,
} from '@ski-planner/shared';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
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
import {
  RAIN_SNOW_BELOW_ISO0_M,
  WeatherStrip,
  type StripDay,
} from '../components/WeatherStrip';
import { hourSky } from '../hourSky';
import {
  Conditions,
  ConfidenceTag,
  Loading,
  Page,
  ScoreBadge,
  SlotStrip,
  Tabs,
  bandFor,
} from '../components/ui';
import { useForecast, useStationDetail } from '../data';
import { usePrefs } from '../prefs';
import { formatDay, formatDrive, formatTemp } from '../format';
import type { StationView } from '../router';
import { NowView } from './StationNow';

const BAND_LABEL: Record<BandId, string> = {
  high: 'Haut',
  low: 'Bas',
  nordic: 'Fond',
};
const BAND_ORDER: BandId[] = ['high', 'low', 'nordic'];

const BandLine = ({ id, band }: { id: BandId; band: BandDay }) => (
  <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
    <p className="font-medium text-slate-900">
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
  <section className="rounded-2xl bg-white p-4 text-sm ring-1 ring-slate-200">
    {title && <h2 className="mb-2 font-semibold">{title}</h2>}
    {children}
  </section>
);

const ExternalLink = ({ href, label }: { href: string; label: string }) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-night active:bg-slate-200"
  >
    {label} ↗
  </a>
);

const Links = ({ station }: { station: Station }) => {
  const { links, skipassSlug } = station;
  if (!links && !skipassSlug) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {links?.webcams && <ExternalLink href={links.webcams} label="Webcams" />}
      {links?.meteoFrance && (
        <ExternalLink href={links.meteoFrance} label="Météo-France montagne" />
      )}
      {links && <ExternalLink href={links.site} label="Site de la station" />}
      {skipassSlug && (
        <>
          <ExternalLink
            href={`https://www.skipass.com/neige/${skipassSlug}.html`}
            label="Bulletin Skipass"
          />
          <ExternalLink
            href={`https://www.skipass.com/meteo/${skipassSlug}.html`}
            label="Météo Skipass"
          />
        </>
      )}
    </div>
  );
};

const HOUR_MS = 3_600_000;
const toMs = (time: string): number => Date.parse(`${time}:00Z`);
const timeAt = (start: string, index: number): string =>
  new Date(toMs(start) + index * HOUR_MS).toISOString().slice(0, 16);
const hourLabel = (time: string): string =>
  `${formatDay(time.slice(0, 10))}, ${Number(time.slice(11, 13))} h`;

/** Indice de l'heure courante (heure de Paris) dans une série. */
const nowIndexOf = (series: DetailSeries): number => {
  const { date, hour } = parisParts(new Date());
  const now = `${date}T${String(hour).padStart(2, '0')}:00`;
  return Math.round((toMs(now) - toMs(series.start)) / HOUR_MS);
};

const SHORT_DAY = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const shortDay = (date: string): string =>
  SHORT_DAY.format(new Date(`${date}T00:00:00Z`));

/** Par pas de trois heures, pour des barres lisibles sur un petit écran. */
/** Température : rouge au-dessus de zéro (la neige se dégrade), vert en dessous. */
const TEMP_STEPS: ColorSteps = [
  { from: -Infinity, color: '#16a34a' },
  { from: 0, color: '#dc2626' },
];
const TEMP_ZONES: ChartZone[] = [
  { to: 0, color: '#f0fdf4', swatch: '#16a34a', label: 'gel' },
  { from: 0, color: '#fef2f2', swatch: '#dc2626', label: 'dégel' },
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
  [0.2, '#fed7aa'],
  [2, '#f97316'],
  [7, '#9a3412'],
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
  { from: -Infinity, color: '#16a34a' },
  { from: GUST.windy, color: '#d97706' },
  { from: GUST.warn, color: '#ea580c' },
  { from: GUST.closed, color: '#dc2626' },
];
const WIND_ZONES: ChartZone[] = [
  { to: GUST.windy, color: '#f0fdf4', swatch: '#16a34a', label: 'calme' },
  {
    from: GUST.windy,
    to: GUST.warn,
    color: '#fffbeb',
    swatch: '#d97706',
    label: 'venté',
  },
  {
    from: GUST.warn,
    to: GUST.closed,
    color: '#fff7ed',
    swatch: '#ea580c',
    label: `remontées menacées (> ${GUST.warn} km/h)`,
  },
  {
    from: GUST.closed,
    color: '#fef2f2',
    swatch: '#dc2626',
    label: `fermetures probables (> ${GUST.closed} km/h)`,
  },
];

/** Largeur des graphiques qui défilent, sous grand écran (px). */
const SCROLL_WIDTH_PX = 960;

/** Vrai en grand écran (lg), où les graphiques tiennent sans défiler. */
const useWideScreen = (): boolean => {
  const query = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setWide(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return wide;
};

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
  // Sous grand écran, graphiques à l'échelle 1 sur une largeur fixe qui défile.
  const size = wide ? {} : { pixelWidth: SCROLL_WIDTH_PX };
  const [view, setView] = useState<number>();
  // Pleine largeur même en grand écran : dessiné à l'échelle 1, aligné sur
  // les libellés du bandeau météo.
  const altitudeSize = wide
    ? view
      ? { pixelWidth: view, axisWidth: 120 }
      : {}
    : size;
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
    label: shortDay(timeAt(series.start, day * 24).slice(0, 10)),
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
    const date = timeAt(series.start, index).slice(0, 10);
    // Bulletin du prévisionniste d'abord (la plus haute limite du jour), sinon
    // estimation par l'isotherme 0 °C du modèle ; seulement s'il précipite.
    const official = (detail.massif?.weather ?? [])
      .filter((step) => step.time.slice(0, 10) === date)
      .flatMap((step) => step.rainSnowLimitM ?? []);
    const freezing = day?.freezingLevelM;
    const rainSnow: StripDay['rainSnow'] =
      snowCm + rainMm < 1
        ? undefined
        : official.length > 0
          ? { altM: Math.max(...official), source: 'bulletin' }
          : freezing !== null && freezing !== undefined
            ? {
                altM: Math.max(0, freezing - RAIN_SNOW_BELOW_ISO0_M),
                source: 'model',
              }
            : undefined;
    return {
      index,
      label,
      sky: day ? skyOf(day) : undefined,
      surface: day?.surface,
      snowCm,
      rainMm,
      rainSnow,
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
  const modelIso0 = onHourlyAxis(
    series.start,
    hours,
    days.map((day) => ({
      time: `${day.date}T12:00`,
      value: day.bands[band]?.freezingLevelM ?? undefined,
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
              <p className={`mt-1 text-[11px] text-slate-600 ${STICKY_LEFT}`}>
                Bulletin Météo-France du massif, toutes les six heures, puis
                l’isotherme 0 °C du modèle (pointillés). La limite pluie-neige
                n’est donnée que lorsqu’il précipite : sous elle, il neige.
              </p>
            </TimeChart>
          </div>
          <div className={`lg:col-span-2 ${STICKY_LEFT}`}>
            {available.length > 1 && (
              <div className="mb-2">
                <Tabs<BandId>
                  options={available.map((id) => ({
                    id,
                    label: `${BAND_LABEL[id]} · ${detail.series[id]?.altM} m`,
                  }))}
                  value={band}
                  onChange={setPicked}
                />
              </div>
            )}
            <p className="mb-2 min-h-8 text-xs text-slate-500">
              {hover === null
                ? 'Fond gris : passé corrigé par les relevés réels. Trait pointillé : maintenant. Touchez un graphique pour lire les valeurs.'
                : `${hourLabel(timeAt(series.start, hover))}${layer ? ` · ${CLOUD_LAYER_LABEL[layer].toLowerCase()}` : ''} · soleil ${series.sunPct[hover]} %`}
            </p>
          </div>
          <div className="lg:col-span-2">
            <WeatherStrip
              {...shared}
              altM={series.altM}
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
            title="Pluie"
            unit="mm par heure"
            emptyLabel="Pas de pluie sur la période"
            series={[
              {
                label: 'Pluie',
                color: SERIES.orange,
                values: series.rainMm,
                kind: 'bar',
                barColor: RAIN_INTENSITY,
              },
            ]}
          >
            <ChartLegend items={RAIN_LEGEND} />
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
                label: 'Fraîche',
                color: SERIES.aqua,
                values: series.powderCm,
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
                color: '#ea580c',
                values: series.gustKmh,
                kind: 'line',
                steps: GUST_STEPS,
              },
            ]}
          />
        </div>
      </div>
    </Card>
  );
};

const PostTable = ({ post }: { post: PostDetail }) => (
  <div className="overflow-x-auto">
    <p className="mb-1 text-xs font-medium text-slate-900">
      {post.name} · {post.altM} m
    </p>
    <table className="w-full text-left text-xs tabular-nums text-slate-700">
      <thead className="text-slate-500">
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
          <tr key={day.date} className="border-t border-slate-100">
            <td className="py-1 pr-2">{shortDay(day.date)}</td>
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
  <details className="rounded-2xl bg-white p-4 text-sm ring-1 ring-slate-200">
    <summary className="cursor-pointer font-semibold">
      Pour en savoir plus : derniers jours et relevés des postes
    </summary>
    <div className="mt-3">
      <ul className="divide-y divide-slate-100">
        {detail.history.map((day) => {
          const band = bandFor(day);
          if (!band) return null;
          return (
            <li key={day.date} className="flex items-center gap-3 py-2">
              <SkyIcon kind={skyOf(band)} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-900">
                  {formatDay(day.date)} · {SURFACE_LABEL[band.surface]}
                </p>
                <Conditions band={band} showSky={false} />
                <p className="text-xs text-slate-500">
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
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
          <p className="text-xs text-slate-500">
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

const DayBlock = ({ day }: { day: DayForecast }) => (
  <details className="group rounded-2xl bg-white ring-1 ring-slate-200">
    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{formatDay(day.date)}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Conditions band={bandFor(day)} />
        </div>
        <div className="mt-1">
          <ConfidenceTag confidence={day.confidence} />
        </div>
      </div>
      {PRACTICES.map((practice) => {
        const result = day.practices[practice];
        if (!result) return null;
        return (
          <div key={practice} className="flex flex-col items-center gap-1">
            <ScoreBadge score={result.score} />
            <span className="text-[10px] text-slate-500">
              {PRACTICE_SHORT[practice]}
            </span>
          </div>
        );
      })}
    </summary>
    <div className="space-y-2 px-4 pb-4">
      {BAND_ORDER.map((id) => {
        const band = day.bands[id];
        return band ? <BandLine key={id} id={id} band={band} /> : null;
      })}
      {PRACTICES.map((practice) => {
        const result = day.practices[practice];
        if (!result) return null;
        return (
          <div key={practice} className="text-xs text-slate-600">
            <p>
              <span className="font-medium text-slate-900">
                {PRACTICE_LABEL[practice]} {result.score}
              </span>{' '}
              · neige {result.snowScore} · météo {result.weatherScore}
            </p>
            <SlotStrip slots={day.slots} practice={practice} />
            {result.warnings.map((warning) => (
              <p key={warning} className="text-amber-800">
                {warning}
              </p>
            ))}
          </div>
        );
      })}
    </div>
  </details>
);

const VIEWS: { id: StationView; label: string }[] = [
  { id: 'maintenant', label: 'Maintenant' },

  { id: 'evolution', label: 'Évolution' },
  { id: 'avenir', label: 'Jours à venir' },
];

const Empty = ({ children }: { children: ReactNode }) => (
  <p className="rounded-2xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">
    {children}
  </p>
);

/** Meilleur jour à venir pour chaque pratique de la station. */
const BestDays = ({ days }: { days: DayForecast[] }) => {
  const best = PRACTICES.flatMap((practice) => {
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
            <ScoreBadge score={result.score} />
            <div className="min-w-0 text-sm">
              <p className="font-medium">
                {PRACTICE_LABEL[practice]} · {formatDay(day.date).toLowerCase()}
              </p>
              <p className="truncate text-xs text-slate-500">
                {result.reasons.join(' · ')}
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
  const { v: view = 'maintenant' } = useSearch({ from: '/station/$id' });
  const navigate = useNavigate();
  const { data: forecast, isPending } = useForecast();
  const { data: detail } = useStationDetail(id);
  const { origin } = usePrefs();
  const station = STATIONS_BY_ID[id];
  const title = station?.name ?? 'Station inconnue';

  if (!forecast) return <Loading isPending={isPending} title={title} />;

  const stationForecast = forecast.stations.find(
    (item) => item.stationId === id,
  );
  const days = stationForecast?.days;
  const notIntegrated = !days || days.length === 0;
  return (
    <Page title={title} back forecast={forecast} wide>
      {station && (
        <Card>
          <p className="font-medium">
            {station.massif} · {station.alt.low}–{station.alt.high} m
          </p>
          <p className="mt-1 text-slate-600">{station.note}</p>
          {origin.min[station.id] !== undefined && (
            <p className="mt-2 text-xs text-slate-500">
              Depuis {origin.name} :{' '}
              {formatDrive(origin.min[station.id] as number)}
            </p>
          )}
          <Links station={station} />
        </Card>
      )}
      <Tabs<StationView>
        options={VIEWS}
        value={view}
        onChange={(next) =>
          void navigate({
            to: '/station/$id',
            params: { id },
            search: next === 'maintenant' ? {} : { v: next },
            replace: true,
          })
        }
      />

      {view === 'maintenant' && (
        <NowView stationForecast={stationForecast} detail={detail} />
      )}

      {view === 'evolution' &&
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
          <Empty>Pas encore de séries horaires pour cette station.</Empty>
        ))}

      {view === 'avenir' &&
        (notIntegrated ? (
          <Empty>Cette station n’est pas encore intégrée.</Empty>
        ) : (
          <>
            <BestDays days={days} />
            <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
              {days.map((day) => (
                <DayBlock key={day.date} day={day} />
              ))}
            </div>
          </>
        ))}
    </Page>
  );
};
