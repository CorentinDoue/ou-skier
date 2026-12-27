import {
  addDays,
  daysBetween,
  depthFor,
  seasonEvents,
  seasonRange,
  seasonsAt,
  type BandId,
  type FallbackPost,
  type SeasonBand,
  type SeasonDepth,
  type SeasonEvent,
  type SeasonEventKind,
  type Station,
  type StationSeason,
} from '@ou-skier/shared';
import { useMemo, useState, type ReactNode } from 'react';
import {
  BAND_LABEL,
  BAND_ORDER,
  DEPTH_STEPS,
  DEPTH_ZONES,
  GUST_STEPS,
  TEMP_ZONES,
  WIND_ZONES,
} from '../chartScales';
import {
  ChartLegend,
  SERIES,
  TimeChart,
  gradientColor,
} from '../components/charts';
import {
  PERIOD_COLOR,
  SEASON_LABELS_PX,
  SeasonStrip,
} from '../components/SeasonStrip';
import { RadioTabs } from '../components/RadioTabs';
import { Blocks, LoadError, Loader } from '../components/states';
import { useStationSeason } from '../data';
import { formatDay, formatMonth, formatRange, formatTemp } from '../format';
import { useWideScreen } from '../hooks';
import { usePrefs } from '../prefs';
import {
  PERIOD_LABEL,
  seasonPeriods,
  type SeasonPeriod,
} from '../seasonPeriods';
import { FREEZE, RAIN, THAW, WIND } from '../weatherColors';

/** Neige tombée dans la journée (cm), de la petite à la grosse chute. */
const DAY_SNOW = gradientColor([
  [2, '#93c5fd'],
  [10, '#3b82f6'],
  [30, '#1e3a8a'],
]);
const DAY_SNOW_LEGEND = [
  { color: DAY_SNOW(2), label: 'quelques cm' },
  { color: DAY_SNOW(10), label: '≈ 10 cm' },
  { color: DAY_SNOW(30), label: '30 cm et plus' },
];

/** Écart d'altitude au-delà duquel la neige au sol d'un poste trompe (m). */
const FAR_POST_M = 300;

const total = (values: (number | null)[]): number =>
  Math.round(values.reduce<number>((sum, value) => sum + (value ?? 0), 0));
/** Assez de jours mesurés pour tracer une courbe qui dise quelque chose. */
const mostlyMeasured = (values: (number | null)[]): boolean =>
  values.filter((value) => value !== null).length >= values.length / 3;

const DOT: Record<SeasonEventKind, string> = {
  first: PERIOD_COLOR.snow,
  snow: PERIOD_COLOR.snow,
  rain: PERIOD_COLOR.rain,
  thaw: PERIOD_COLOR.warm,
  dry: SERIES.gray,
};

const eventText = (event: SeasonEvent): { title: string; detail: string } => {
  switch (event.kind) {
    case 'first':
      return { title: 'Première neige', detail: `${event.value} cm tombés` };
    case 'snow':
      return {
        title: event.renewal ? 'Reneige' : 'Chute de neige',
        detail: `${event.value} cm tombés`,
      };
    case 'rain':
      return { title: 'Pluie', detail: `${event.value} mm` };
    case 'thaw':
      return {
        title: 'Redoux',
        detail: `peu ou pas de gel, jusqu’à ${formatTemp(event.value)}`,
      };
    case 'dry':
      return {
        title: 'Sans neige fraîche',
        detail: `${event.value} jours de suite`,
      };
  }
};

/** Une période de la frise en clair : ses dates, ses cumuls, ses extrêmes. */
const periodText = (
  start: string,
  band: SeasonBand,
  { kind, from, to }: SeasonPeriod,
): string => {
  const cut = (values: (number | null)[]): (number | null)[] =>
    values.slice(from, to + 1);
  const snow = total(cut(band.snowCm));
  const rain = total(cut(band.rainMm));
  const known = [...cut(band.tMinC), ...cut(band.tMaxC)].filter(
    (value) => value !== null,
  );
  return [
    `${PERIOD_LABEL[kind]}, ${formatRange(addDays(start, from), addDays(start, to))}`,
    ...(snow > 0 ? [`${snow}\u00a0cm de neige`] : []),
    ...(rain > 0 ? [`${rain}\u00a0mm de pluie`] : []),
    ...(known.length > 0
      ? [
          `${formatTemp(Math.min(...known))} à ${formatTemp(Math.max(...known))}`,
        ]
      : []),
  ].join(' · ');
};

/** Moments marquants, dans l'ordre et rangés par mois. */
const Events = ({ events }: { events: SeasonEvent[] }) => {
  const months = new Map<string, SeasonEvent[]>();
  for (const event of events) {
    const month = event.from.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), event]);
  }
  return (
    <div className="gap-x-8 sm:columns-2 lg:columns-3">
      {[...months].map(([month, items]) => (
        <section key={month} className="mb-4 break-inside-avoid">
          <h3 className="mb-1 text-xs font-semibold text-base-content/70">
            {formatMonth(month)}
          </h3>
          <ul className="space-y-1.5">
            {items.map((event) => {
              const { title, detail } = eventText(event);
              return (
                <li
                  key={`${event.kind}-${event.from}`}
                  className="flex items-baseline gap-2"
                >
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ background: DOT[event.kind] }}
                  />
                  <span className="min-w-0">
                    <span className="font-medium">{title}</span>{' '}
                    <span className="text-xs text-base-content/70">
                      {formatRange(event.from, event.to)} · {detail}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
};

const Fact = ({
  value,
  label,
  sub,
}: {
  value: ReactNode;
  label: string;
  sub?: string;
}) => (
  <div className="tile p-3">
    <p className="tile-value tabular-nums">{value}</p>
    <p className="text-xs">{label}</p>
    {sub && <p className="mt-0.5 text-xs opacity-80">{sub}</p>}
  </div>
);

/** Début de chaque mois ; un mois à peine entamé n'a pas la place de son nom. */
const monthStarts = (
  start: string,
  count: number,
): { index: number; label: string }[] =>
  Array.from({ length: count }, (_, index) => index)
    .filter((index) => addDays(start, index).endsWith('-01'))
    .map((index) => ({
      index,
      label:
        count - index > 18
          ? formatMonth(addDays(start, index).slice(0, 7), 'short')
          : '',
    }));

const SeasonCharts = ({
  start,
  count,
  band,
  depth,
  hover,
  onHover,
}: {
  start: string;
  count: number;
  band: SeasonBand;
  depth: SeasonDepth | undefined;
  hover: number | null;
  onHover: (index: number | null) => void;
}) => {
  const wide = useWideScreen();
  const shared = {
    // Un graphique par ligne, calé sur la frise : un même jour se lit à la
    // verticale.
    axisWidth: wide ? SEASON_LABELS_PX.wide : SEASON_LABELS_PX.narrow,
    hours: count,
    dayStarts: monthStarts(start, count),
    // Le nom du mois au milieu de sa plage.
    stepsPerDay: 30,
    nowIndex: -1,
    observedHours: 0,
    hover,
    onHover,
  };
  return (
    <section className="card bg-base-100 p-4 shadow-card text-sm">
      <h2 className="card-heading mb-1">Jour par jour</h2>
      <p className="mb-3 text-xs text-base-content/70">
        {hover === null
          ? 'Touchez un graphique pour lire une journée.'
          : formatDay(addDays(start, hover))}
      </p>
      <div className="grid grid-cols-1 gap-y-5">
        {depth ? (
          <TimeChart
            {...shared}
            title="Neige au sol mesurée"
            unit="cm"
            includeZero
            zones={DEPTH_ZONES}
            series={[
              {
                label: 'Hauteur',
                color: SERIES.blue,
                values: depth.cm,
                kind: 'line',
                steps: DEPTH_STEPS,
              },
            ]}
          >
            <p className="mt-1 text-xs text-base-content/70">
              {depthSource(depth, band.altM)}
            </p>
          </TimeChart>
        ) : (
          <NotMeasured title="Neige au sol mesurée">
            Aucun poste proche ne mesure la neige au sol.
          </NotMeasured>
        )}
        <TimeChart
          {...shared}
          title="Neige tombée"
          unit="cm par jour"
          emptyLabel="Pas de neige sur la période"
          series={[
            {
              label: 'Neige',
              color: SERIES.blue,
              values: band.snowCm,
              kind: 'bar',
              barColor: DAY_SNOW,
            },
          ]}
        >
          <ChartLegend items={DAY_SNOW_LEGEND} />
        </TimeChart>
        <TimeChart
          {...shared}
          title="Pluie"
          unit="mm par jour"
          emptyLabel="Pas de pluie sur la période"
          series={[
            { label: 'Pluie', color: RAIN, values: band.rainMm, kind: 'bar' },
          ]}
        />
        <TimeChart
          {...shared}
          title="Température"
          unit="°C"
          includeZero
          zones={TEMP_ZONES}
          series={[
            {
              label: 'Max',
              color: THAW.line,
              values: band.tMaxC,
              kind: 'line',
            },
            {
              label: 'Min',
              color: FREEZE.line,
              values: band.tMinC,
              kind: 'line',
            },
          ]}
        />
        {mostlyMeasured(band.gustKmh) ? (
          <TimeChart
            {...shared}
            title="Rafales"
            unit="km/h"
            includeZero
            zones={WIND_ZONES}
            series={[
              {
                label: 'Rafales',
                color: WIND.strong.line,
                values: band.gustKmh,
                kind: 'line',
                steps: GUST_STEPS,
              },
            ]}
          >
            {band.gustFrom && (
              <p className="mt-1 text-xs text-base-content/70">
                {gustSource(band.gustFrom, band.altM)}
              </p>
            )}
          </TimeChart>
        ) : (
          <NotMeasured title="Rafales">
            Aucun poste proche ne les relève à une altitude comparable.
          </NotMeasured>
        )}
      </div>
    </section>
  );
};

/** À la place d'un graphique : la mesure n'existe pas, et la page le dit. */
const NotMeasured = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <div>
    <h3 className="text-xs font-medium">{title}</h3>
    <p className="mt-2 rounded-box bg-base-200 p-3 text-xs text-base-content/70">
      {children}
    </p>
  </div>
);

/** « Poste LA MASSE, 2800 m, à 16 km » */
const postText = ({
  name,
  altM,
  km,
}: Pick<SeasonDepth, 'name' | 'altM' | 'km'>): string =>
  `Poste ${name}, ${altM} m${km ? `, à ${km}\u00a0km` : ''}`;

/** Poste de repli des rafales, et ce qu'il vaut pour l'altitude choisie. */
const gustSource = (post: FallbackPost, altM: number): string => {
  const gap = altM - post.altM;
  if (Math.abs(gap) <= FAR_POST_M) return `${postText(post)}.`;
  return `${postText(post)}, soit ${Math.abs(gap)} m plus ${gap > 0 ? 'bas : il y a en général plus' : 'haut : il y a en général moins'} de vent à ${altM} m.`;
};

/** D'où vient la hauteur, et ce qu'elle vaut pour l'altitude choisie. */
const depthSource = (depth: SeasonDepth, altM: number): string => {
  const gap = altM - depth.altM;
  const where = postText(depth);
  if (Math.abs(gap) <= FAR_POST_M) return `${where}.`;
  return `${where}, soit ${Math.abs(gap)} m plus ${gap > 0 ? 'bas : il y a en général plus' : 'haut : il y a en général moins'} de neige à ${altM} m.`;
};

/** Ne garde que les jours d'avant `today` (version passée du site). */
const cutBefore = (data: StationSeason, today: string): StationSeason => {
  const count = Math.max(0, daysBetween(data.start, today));
  const cut = (values: (number | null)[]) => values.slice(0, count);
  return {
    ...data,
    bands: Object.fromEntries(
      Object.entries(data.bands).map(([id, band]) => [
        id,
        {
          ...band,
          tMinC: cut(band.tMinC),
          tMaxC: cut(band.tMaxC),
          snowCm: cut(band.snowCm),
          rainMm: cut(band.rainMm),
          gustKmh: cut(band.gustKmh),
        },
      ]),
    ),
    depths: data.depths.map((item) => ({ ...item, cm: cut(item.cm) })),
  };
};

const SeasonContent = ({
  data,
  band,
}: {
  data: StationSeason;
  band: SeasonBand;
}) => {
  const count = band.snowCm.length;
  // Le même jour est montré sur la frise et sur les graphiques.
  const [hover, setHover] = useState<number | null>(null);
  const events = useMemo(
    () => seasonEvents(data.start, band),
    [data.start, band],
  );
  const periods = useMemo(() => seasonPeriods(band), [band]);
  const hovered =
    hover === null
      ? undefined
      : periods.find(({ from, to }) => from <= hover && hover <= to);
  if (count === 0) {
    return (
      <p className="card bg-base-100 p-4 shadow-card text-sm">
        La saison commence : premiers relevés demain matin.
      </p>
    );
  }
  const depth = depthFor(data, band.altM);
  const last = addDays(data.start, count - 1);
  const over = last === seasonRange(data.season).end;
  const first = events.find((event) => event.kind === 'first');
  const lastDepth = depth?.cm.at(-1);
  const deepest = Math.max(0, ...(depth?.cm ?? []).map((value) => value ?? 0));
  const peakDate = addDays(data.start, depth?.cm.indexOf(deepest) ?? 0);
  const deepestOn = formatRange(peakDate, peakDate);
  // Saison finie, ou poste muet hier : le maximum plutôt qu'un tiret.
  const atPeak = over || typeof lastDepth !== 'number';
  // Pluie tombée sur la neige : avant la première, elle ne dit rien.
  const rainFrom = first ? daysBetween(data.start, first.from) : count;
  const rained = band.rainMm.slice(rainFrom);
  return (
    <>
      <section className="card bg-base-100 p-4 shadow-card text-sm">
        <h2 className="card-heading">
          {over ? 'Bilan de la saison' : 'Depuis le début de la saison'}
        </h2>
        <p className="mb-3 text-xs text-base-content/70">
          À {band.altM} m, du {formatRange(data.start, last)}
        </p>
        <div className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Fact
            value={<>{total(band.snowCm)}&nbsp;cm</>}
            label="de neige tombée, en cumul"
          />
          <Fact
            value={first ? formatRange(first.from, first.from) : '–'}
            label="première neige"
          />
          <Fact
            value={<>{total(rained)}&nbsp;mm</>}
            label="de pluie depuis la première neige"
            sub={`en ${rained.filter((value) => (value ?? 0) >= 1).length} jours`}
          />
          {depth && deepest > 0 && (
            <Fact
              value={<>{atPeak ? deepest : lastDepth}&nbsp;cm</>}
              label={`au sol ${atPeak ? 'au plus haut' : 'hier'}, à ${depth.altM} m`}
              sub={atPeak ? `le ${deepestOn}` : `au plus haut ${deepest} cm`}
            />
          )}
        </div>
        <p className="mb-2 min-h-8 text-xs text-base-content/70">
          {!hovered
            ? 'Touchez une période pour en lire le détail.'
            : periodText(data.start, band, hovered)}
        </p>
        <SeasonStrip
          band={band}
          periods={periods}
          months={monthStarts(data.start, count)}
          hover={hover}
          onHover={setHover}
        />
        {events.length > 0 && (
          <details className="collapse collapse-arrow mt-2">
            <summary className="collapse-title min-h-0 px-0 py-3 text-sm font-medium after:top-5!">
              Moments marquants, avec leurs dates
            </summary>
            <div className="collapse-content px-0">
              <Events events={events} />
            </div>
          </details>
        )}
      </section>
      <SeasonCharts
        start={data.start}
        count={count}
        band={band}
        depth={depth}
        hover={hover}
        onHover={setHover}
      />
      <p className="text-xs text-base-content/70">
        D’après les relevés réels des postes Météo-France voisins, complétés
        chaque matin. Température ramenée à l’altitude choisie{'\u00a0'}; pluie
        et neige séparées selon cette température. Les pluviomètres captent mal
        la neige par vent fort : le cumul peut être un peu bas.
      </p>
    </>
  );
};

/**
 * Onglet « Saison » : ce qu'une altitude a reçu depuis le 1er octobre, d'après
 * les seuls relevés, pour la saison en cours et les précédentes.
 */
export const SeasonView = ({
  station,
  today,
  season,
  band,
  onPick,
}: {
  station: Station;
  today: string;
  season: string | undefined;
  band: BandId | undefined;
  onPick: (picked: { saison?: string; alt?: BandId }) => void;
}) => {
  const seasons = seasonsAt(today);
  const shown = season && seasons.includes(season) ? season : seasons[0]!;
  const query = useStationSeason(station.id, shown);
  const { practice } = usePrefs();
  const data = useMemo(
    () => query.data && cutBefore(query.data, today),
    [query.data, today],
  );
  const available = BAND_ORDER.filter((id) => data?.bands[id]);
  const usual: BandId | undefined =
    practice === 'nordic' ? 'nordic' : undefined;
  const id = [band, usual, ...available].find(
    (item) => item && available.includes(item),
  );
  const picked = id && data?.bands[id];
  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <RadioTabs
          label="Saison"
          options={seasons.map((item) => ({
            id: item,
            label: item.replace('-', '\u2013'),
          }))}
          value={shown}
          onChange={(saison) => onPick({ saison })}
        />
        {id && available.length > 1 && (
          <RadioTabs<BandId>
            label="Altitude"
            options={available.map((item) => ({
              id: item,
              label: `${BAND_LABEL[item]} ${data?.bands[item]?.altM} m`,
            }))}
            value={id}
            onChange={(alt) => onPick({ alt })}
          />
        )}
      </div>
      {picked && data ? (
        <SeasonContent data={data} band={picked} />
      ) : query.isPending ? (
        <Loader label="Chargement de la saison…" className="space-y-3">
          <Blocks count={2} className="h-56" />
        </Loader>
      ) : (
        <LoadError
          message="L’historique de cette saison n’est pas disponible pour le moment."
          onRetry={() => void query.refetch()}
        />
      )}
    </div>
  );
};
