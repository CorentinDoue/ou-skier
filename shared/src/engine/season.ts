import { stationBands, type Station } from '../stations';
import { addDays, daysBetween } from '../time';
import type {
  BandId,
  FallbackPost,
  SeasonBand,
  SeasonDepth,
  StationSeason,
  WeatherPostSeries,
} from '../types';
import { nearestReader, LAPSE_RATE, wetBulbFrom } from './observed';
import { distanceKm } from './snowMap';
import { snowFraction, snowRatio } from './snowpack';
import { measuredSnowfall } from './verification';

/**
 * Historique d'une saison, jour par jour, d'après les seuls relevés des postes
 * météo : ni modèle, ni estimation de la surface de neige. Il sert à voir ce
 * qu'une altitude a reçu, pas à noter une journée : les trois pratiques le
 * lisent tel quel, et aucune note n'en dépend.
 */
export const SEASON = {
  /**
   * À augmenter quand un calcul de ce fichier change : les saisons publiées
   * avec un autre numéro sont refaites en entier à la collecte suivante.
   */
  version: 1,
  /** Première saison publiée : les relevés plus anciens ne sont pas lus. */
  first: '2025-2026',
  /** Du 1er octobre au 31 mai compris. */
  fromMonth: 10,
  startDay: '10-01',
  endDay: '05-31',
  /** Heures relevées en dessous desquelles une journée est dite inconnue. */
  minHours: 18,
  /** Humidité supposée quand il précipite et qu'aucun poste ne la mesure (%). */
  wetHumidityPct: 95,
  /**
   * Écart d'altitude maximal d'un poste de repli pour les rafales (m) : le vent
   * d'un sommet ne dit rien de celui d'une vallée.
   */
  maxGustGapM: 800,
};

/** Saison d'une date : « 2026-2027 » d'octobre 2026 à septembre 2027. */
export const seasonOf = (date: string): string => {
  const year = Number(date.slice(0, 4));
  const first = Number(date.slice(5, 7)) >= SEASON.fromMonth ? year : year - 1;
  return `${first}-${first + 1}`;
};

/** Premier et dernier jour d'une saison. */
export const seasonRange = (
  season: string,
): { start: string; end: string } => ({
  start: `${season.slice(0, 4)}-${SEASON.startDay}`,
  end: `${season.slice(5)}-${SEASON.endDay}`,
});

/** Saisons publiées à une date, la plus récente en tête. */
export const seasonsAt = (date: string): string[] => {
  const seasons: string[] = [];
  for (
    let first = Number(seasonOf(date).slice(0, 4));
    first >= Number(SEASON.first.slice(0, 4));
    first -= 1
  ) {
    seasons.push(`${first}-${first + 1}`);
  }
  return seasons;
};

const round1 = (value: number): number => Math.round(value * 10) / 10;
const sum = (values: number[]): number =>
  values.reduce((total, value) => total + value, 0);
const known = (values: (number | undefined)[]): number[] =>
  values.filter((value): value is number => value !== undefined);

const HOURS = Array.from(
  { length: 24 },
  (_, hour) => `T${String(hour).padStart(2, '0')}:00`,
);

/** Mesures d'une journée à une altitude ; `null` quand elles manquent. */
interface SeasonDay {
  tMinC: number | null;
  tMaxC: number | null;
  snowCm: number | null;
  rainMm: number | null;
  gustKmh: number | null;
}

/**
 * Résume les journées demandées à une altitude. Pour chaque grandeur, le poste
 * le plus proche en altitude qui la mesure, comme pour les jours rejoués.
 *
 * Neige tombée : la plus grande de deux mesures. Le pluviomètre, réparti entre
 * pluie et neige selon la température humide, capte mal les flocons par vent
 * fort. La hausse de la hauteur au sol comble ce manque, mais elle compte aussi
 * la neige soufflée : elle n'est retenue que les jours où il a précipité, et
 * pour la part tombée en neige à cette altitude.
 */
const measureDays = (
  posts: WeatherPostSeries[],
  altM: number,
  dates: string[],
): SeasonDay[] => {
  const read = nearestReader(posts, altM);
  return dates.map((date) => {
    const hours = HOURS.map((hour) => {
      const time = `${date}${hour}`;
      const temp = read(time, 'tempC');
      const precipMm = read(time, 'precipMm')?.hour.precipMm;
      const tempC =
        temp &&
        (temp.hour.tempC as number) - LAPSE_RATE * (altM - temp.post.altM);
      const humidity =
        temp?.hour.humidityPct ??
        read(time, 'humidityPct')?.hour.humidityPct ??
        SEASON.wetHumidityPct;
      const snowPart =
        tempC === undefined
          ? undefined
          : snowFraction(wetBulbFrom(tempC, humidity));
      return {
        tempC,
        precipMm,
        snowPart,
        gustKmh: read(time, 'gustKmh')?.hour.gustKmh,
      };
    });
    const enough = (values: number[]): boolean =>
      values.length >= SEASON.minHours;
    const temps = known(hours.map((hour) => hour.tempC));
    const gusts = known(hours.map((hour) => hour.gustKmh));
    const wet = hours.flatMap(({ tempC, precipMm, snowPart }) =>
      tempC === undefined || precipMm === undefined || snowPart === undefined
        ? []
        : [{ tempC, precipMm, snowPart }],
    );
    const rain = wet.map((hour) => hour.precipMm * (1 - hour.snowPart));
    const totalMm = sum(wet.map((hour) => hour.precipMm));
    const wetEnough = enough(rain);

    let snowCm: number | null = null;
    if (wetEnough) {
      const gauged = sum(
        wet.map(
          (hour) => hour.precipMm * hour.snowPart * snowRatio(hour.tempC),
        ),
      );
      const share = totalMm > 0 ? 1 - sum(rain) / totalMm : 0;
      snowCm = round1(Math.max(gauged, share * (risenCm(read, date) ?? 0)));
    }
    return {
      tMinC: enough(temps) ? round1(Math.min(...temps)) : null,
      tMaxC: enough(temps) ? round1(Math.max(...temps)) : null,
      snowCm,
      rainMm: wetEnough ? round1(sum(rain)) : null,
      gustKmh: enough(gusts) ? Math.max(...gusts) : null,
    };
  });
};

/** Hausse de la neige au sol dans la journée, au poste le plus proche. */
const risenCm = (
  read: ReturnType<typeof nearestReader>,
  date: string,
): number | undefined => {
  const depths = HOURS.map((hour) => read(`${date}${hour}`, 'snowDepthCm'));
  // Un seul poste : passer de l'un à l'autre ferait une fausse hausse.
  const post = depths.find((item) => item)?.post;
  return measuredSnowfall(
    depths.map((item) =>
      item && item.post === post ? item.hour.snowDepthCm : undefined,
    ),
  );
};

const datesBetween = (from: string, to: string): string[] =>
  Array.from({ length: Math.max(0, daysBetween(from, to) + 1) }, (_, index) =>
    addDays(from, index),
  );

/** Ce dont dépend une saison publiée : si l'un change, elle est à refaire. */
const basisOf = (station: Station): string =>
  JSON.stringify([
    SEASON.version,
    stationBands(station),
    (station.weatherPosts ?? []).map((post) => post.id),
    (station.seasonPosts ?? []).map((post) => [post.id, post.reads]),
  ]);

/** La saison publiée vaut-elle encore pour cette station ? */
export const seasonIsCurrent = (
  station: Station,
  stored: StationSeason | undefined,
): stored is StationSeason => stored?.basis === basisOf(station);

/** Colonne complétée : une mesure nouvelle l'emporte, un manque n'efface rien. */
const patch = (
  before: (number | null)[],
  offset: number,
  fresh: (number | null)[],
): (number | null)[] => [
  ...before.slice(0, offset),
  ...fresh.map((value, index) => value ?? before[offset + index] ?? null),
  ...before.slice(offset + fresh.length),
];

/** Poste de repli des rafales : le plus proche en altitude, sans trop d'écart. */
const gustFallback = (
  posts: WeatherPostSeries[],
  altM: number,
): WeatherPostSeries | undefined => {
  const gap = (post: WeatherPostSeries): number => Math.abs(post.altM - altM);
  return posts
    .filter((post) => gap(post) <= SEASON.maxGustGapM)
    .sort((a, b) => gap(a) - gap(b))[0];
};

const kmFrom = (station: Station, post: WeatherPostSeries): number =>
  post.lat === undefined || post.lon === undefined
    ? 0
    : Math.round(distanceKm(station.coords, { lat: post.lat, lon: post.lon }));

/**
 * Complète une saison avec les relevés des jours `from` à `to`. Les jours
 * d'avant sont repris de `stored` sans être recalculés ; sans `stored`, `from`
 * est le premier jour de la saison.
 */
export const extendSeason = (args: {
  station: Station;
  season: string;
  posts: WeatherPostSeries[];
  from: string;
  to: string;
  stored?: StationSeason;
}): StationSeason => {
  const { station, season, posts, from, to, stored } = args;
  const { start } = seasonRange(season);
  const offset = daysBetween(start, from);
  if (
    offset < 0 ||
    offset > (stored ? daysBetween(start, stored.through) + 1 : 0)
  )
    throw new Error(`Saison ${season} de ${station.id} : jours manquants`);
  const dates = datesBetween(from, to);
  const gap = Array.from({ length: offset }, () => null);
  // Postes de repli : chacun ne sert qu'aux mesures déclarées, et seulement
  // les jours où les postes voisins ne les ont pas.
  const extras = station.seasonPosts ?? [];
  const own = posts.filter(({ id }) => !extras.some((post) => post.id === id));
  const extraFor = (read: (typeof extras)[number]['reads'][number]) =>
    posts.filter(({ id }) =>
      extras.some((post) => post.id === id && post.reads.includes(read)),
    );

  const bands: StationSeason['bands'] = {};
  for (const [id, altM] of Object.entries(stationBands(station)) as [
    BandId,
    number,
  ][]) {
    const precipPosts = extraFor('precip');
    const fallback =
      precipPosts.length > 0
        ? measureDays([...own, ...precipPosts], altM, dates)
        : [];
    const gustPost = gustFallback(extraFor('gust'), altM);
    const gusts = gustPost ? measureDays([gustPost], altM, dates) : [];
    const days = measureDays(own, altM, dates).map((day, index) => ({
      ...day,
      snowCm: day.snowCm ?? fallback[index]?.snowCm ?? null,
      rainMm: day.rainMm ?? fallback[index]?.rainMm ?? null,
      gustKmh: day.gustKmh ?? gusts[index]?.gustKmh ?? null,
    }));
    const gustFrom: FallbackPost | undefined = gustPost
      ? {
          id: gustPost.id,
          name: gustPost.name,
          altM: gustPost.altM,
          km: kmFrom(station, gustPost),
        }
      : stored?.bands[id]?.gustFrom;
    const column = (key: keyof SeasonDay): (number | null)[] =>
      patch(
        stored?.bands[id]?.[key] ?? gap,
        offset,
        days.map((day) => day[key]),
      );
    const band: SeasonBand = {
      altM,
      tMinC: column('tMinC'),
      tMaxC: column('tMaxC'),
      snowCm: column('snowCm'),
      rainMm: column('rainMm'),
      gustKmh: column('gustKmh'),
      ...(gustFrom ? { gustFrom } : {}),
    };
    bands[id] = band;
  }

  // Neige au sol : telle que mesurée à chaque poste, en fin de journée.
  const depths: SeasonDepth[] = [];
  const depthPosts = [
    ...(station.weatherPosts ?? []),
    ...extras.filter(({ reads }) => reads.includes('depth')),
  ];
  for (const { id } of depthPosts) {
    const post = posts.find((item) => item.id === id);
    const before = stored?.depths.find((item) => item.id === id);
    const last = new Map<string, number>();
    for (const hour of post?.hours ?? []) {
      if (hour.snowDepthCm !== undefined)
        last.set(hour.time.slice(0, 10), Math.round(hour.snowDepthCm));
    }
    const cm = patch(
      before?.cm ?? gap,
      offset,
      dates.map((date) => last.get(date) ?? null),
    );
    const named = post ?? before;
    if (!named || cm.every((value) => value === null)) continue;
    const km = !extras.some((extra) => extra.id === id)
      ? undefined
      : post
        ? kmFrom(station, post)
        : before?.km;
    depths.push({
      id,
      name: named.name,
      altM: named.altM,
      ...(km === undefined ? {} : { km }),
      cm,
    });
  }

  return {
    stationId: station.id,
    season,
    basis: basisOf(station),
    start,
    through: stored && stored.through > to ? stored.through : to,
    bands,
    depths,
  };
};

/**
 * Poste qui montre la neige au sol pour une altitude : le plus proche, parmi
 * ceux qui l'ont mesurée au moins la moitié du temps que le plus assidu.
 */
export const depthFor = (
  season: StationSeason,
  altM: number,
): SeasonDepth | undefined => {
  const count = (item: SeasonDepth): number =>
    item.cm.filter((value) => value !== null).length;
  const most = Math.max(0, ...season.depths.map(count));
  return season.depths
    .filter((item) => count(item) >= most / 2)
    .sort((a, b) => Math.abs(a.altM - altM) - Math.abs(b.altM - altM))[0];
};

/**
 * Seuils des moments marquants. Les mêmes pour les trois pratiques, car ils
 * disent ce que la neige a subi : une chute fait la poudreuse et recharge les
 * pistes ; la pluie et le redoux, puis le regel, durcissent les trois.
 */
export const SEASON_EVENTS = {
  /** Première neige : premier jour avec au moins autant (cm). */
  firstSnowCm: 3,
  /** Jour de neige, et total qui fait une chute marquante (cm). */
  snowDayCm: 1,
  snowTotalCm: 20,
  /** Jour de pluie, et total qui fait un épisode marquant (mm). */
  rainDayMm: 1,
  rainTotalMm: 10,
  /** Redoux : jours sans gel de l'air, même la nuit (à une nuit près). */
  thawDays: 3,
  /** Période sans neige fraîche (jours). */
  dryDays: 14,
};

export type SeasonEventKind = 'first' | 'snow' | 'rain' | 'thaw' | 'dry';

/** Un moment marquant de la saison, du jour `from` au jour `to` compris. */
export interface SeasonEvent {
  kind: SeasonEventKind;
  from: string;
  to: string;
  /** Neige tombée (cm), pluie (mm), ou température maximale (°C) */
  value: number;
  /** Chute qui recouvre une neige passée par la pluie, le redoux ou le sec */
  renewal?: boolean;
}

/** Suites de jours qui remplissent une condition, à `gap` jours manqués près. */
const runs = (
  count: number,
  matches: (index: number) => boolean,
  gap: number,
): { from: number; to: number }[] => {
  const found: { from: number; to: number }[] = [];
  for (let index = 0; index < count; index += 1) {
    if (!matches(index)) continue;
    const last = found.at(-1);
    if (last && index - last.to <= gap + 1) last.to = index;
    else found.push({ from: index, to: index });
  }
  return found;
};

/**
 * Moments marquants d'une altitude, dans l'ordre : première neige, chutes,
 * pluie, redoux, périodes sèches. Ces trois derniers ne comptent qu'après une
 * première vraie chute : avant, il n'y a pas de neige à abîmer.
 */
export const seasonEvents = (
  start: string,
  band: SeasonBand,
): SeasonEvent[] => {
  const rules = SEASON_EVENTS;
  const count = band.snowCm.length;
  const total = (values: (number | null)[], from: number, to: number): number =>
    sum(values.slice(from, to + 1).map((value) => value ?? 0));
  const snowed = (index: number): boolean =>
    (band.snowCm[index] ?? 0) >= rules.snowDayCm;
  const first = band.snowCm.findIndex(
    (value) => (value ?? 0) >= rules.firstSnowCm,
  );
  if (first < 0) return [];

  const events: {
    kind: SeasonEventKind;
    from: number;
    to: number;
    value: number;
  }[] = [];
  for (const run of runs(count, snowed, 1)) {
    const value = total(band.snowCm, run.from, run.to);
    if (run.from <= first && first <= run.to) {
      events.push({ kind: 'first', ...run, value });
    } else if (run.from > first && value >= rules.snowTotalCm) {
      events.push({ kind: 'snow', ...run, value });
    }
  }
  const settled = events
    .filter((event) => event.value >= rules.snowTotalCm)
    .map((event) => event.to)
    .sort((a, b) => a - b)[0];
  const after = (index: number): boolean =>
    settled !== undefined && index > settled;
  for (const run of runs(
    count,
    (index) => after(index) && (band.rainMm[index] ?? 0) >= rules.rainDayMm,
    1,
  )) {
    const value = total(band.rainMm, run.from, run.to);
    if (value >= rules.rainTotalMm)
      events.push({ kind: 'rain', ...run, value });
  }
  for (const run of runs(
    count,
    (index) => after(index) && (band.tMinC[index] ?? -1) > 0,
    1,
  )) {
    if (run.to - run.from + 1 < rules.thawDays) continue;
    const value = Math.max(
      ...known(
        band.tMaxC.slice(run.from, run.to + 1).map((item) => item ?? undefined),
      ),
    );
    events.push({ kind: 'thaw', ...run, value });
  }
  // Sec : aucun jour de neige, et des mesures pour le dire.
  for (const run of runs(
    count,
    (index) => after(index) && band.snowCm[index] !== null && !snowed(index),
    0,
  )) {
    const days = run.to - run.from + 1;
    if (days >= rules.dryDays)
      events.push({ kind: 'dry', ...run, value: days });
  }

  events.sort((a, b) => a.from - b.from || a.to - b.to);
  let worn = false;
  return events.map(({ kind, from, to, value }) => {
    const falls = kind === 'first' || kind === 'snow';
    const renewal = kind === 'snow' && worn;
    worn = !falls;
    return {
      kind,
      from: addDays(start, from),
      to: addDays(start, to),
      value: Math.round(value),
      ...(renewal ? { renewal } : {}),
    };
  });
};
