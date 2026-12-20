import { stationBands, type Station } from '../stations';
import { addDays, daysBetween, parisDate } from '../time';
import {
  PRACTICES,
  type BandDay,
  type BandId,
  type Confidence,
  type DayForecast,
  type Forecast,
  type HourlyInput,
  type MassifBulletin,
  type ModelRun,
  type PracticeScore,
  type Practice,
  type SlotForecast,
  type SnowPoint,
  type StationDetail,
  type StationFacts,
  type StationForecast,
  type StationObservation,
  type WeatherPostSeries,
} from '../types';
import { buildBandDays, type BandDayWithSlots } from './daily';
import type { MeasuredDepth, ObservedDepth } from './depth';
import {
  applyBulletinWeather,
  bulletinDepthAt,
  bulletinRiskOn,
} from './bulletin';
import { buildStationDetail } from './detail';
import { applyObservedWeather } from './observed';
import { scorePractice } from './score';
import { estimateDepth } from './snowMap';

/** Météo horaire d'une station sur une tranche d'altitude. */
export interface StationBandWeather {
  stationId: string;
  band: BandId;
  altM: number;
  hours: HourlyInput[];
}

const CONFIDENCE_ORDER: Confidence[] = ['high', 'medium', 'low', 'trend'];

/** Fiabilité selon l'échéance, abaissée d'un cran si les modèles divergent. */
export const confidenceFor = (
  leadDays: number,
  modelsDisagree = false,
): Confidence => {
  let level = 3;
  if (leadDays <= 2) level = 0;
  else if (leadDays <= 5) level = 1;
  else if (leadDays <= 9) level = 2;
  if (modelsDisagree) level = Math.min(3, level + 1);
  return CONFIDENCE_ORDER[level] as Confidence;
};

/**
 * Hauteur de neige mesurée, ramenée à l'altitude d'une tranche par
 * interpolation entre le bas et le haut des pistes.
 */
export const observedDepthAt = (
  altM: number,
  observation: StationObservation | undefined,
): ObservedDepth | undefined => {
  if (!observation) return undefined;
  const { depthTopCm, depthBottomCm, altTopM, altBottomM, date } = observation;
  if (depthTopCm === undefined && depthBottomCm === undefined) return undefined;
  if (
    depthTopCm === undefined ||
    depthBottomCm === undefined ||
    altTopM === undefined ||
    altBottomM === undefined ||
    altTopM <= altBottomM
  ) {
    return { cm: (depthTopCm ?? depthBottomCm) as number, date };
  }
  const position = Math.min(
    1,
    Math.max(0, (altM - altBottomM) / (altTopM - altBottomM)),
  );
  return {
    cm: depthBottomCm + position * (depthTopCm - depthBottomCm),
    date,
  };
};

/** Série de hauteurs de neige du poste le plus proche en altitude qui en mesure. */
const measuredDepthNear = (
  posts: WeatherPostSeries[],
  altM: number,
): MeasuredDepth[] => {
  const series = posts
    .map((post) => ({
      gap: Math.abs(post.altM - altM),
      depths: post.hours.flatMap((hour) =>
        hour.snowDepthCm === undefined
          ? []
          : [{ time: hour.time, cm: hour.snowDepthCm }],
      ),
    }))
    .filter((item) => item.depths.length >= 24)
    .sort((a, b) => a.gap - b.gap);
  return series[0]?.depths ?? [];
};

/** Jours écoulés rejoués et conservés pour la fiche d'une station. */
export const HISTORY_DAYS = 5;

export interface PreparedBand {
  band: BandId;
  altM: number;
  /** Météo horaire, corrigée par les relevés réels pour le passé */
  hours: HourlyInput[];
  observedDepth: ObservedDepth | undefined;
  /** Hauteurs mesurées par le poste le plus proche en altitude */
  measuredDepth: MeasuredDepth[];
}

export interface PreparedStation {
  bands: PreparedBand[];
  depthSource: StationForecast['depthSource'];
}

/**
 * Prépare les tranches d'altitude d'une station : météo corrigée par les
 * relevés et par le bulletin du massif, et hauteur de neige de référence.
 * Celle-ci vient du bulletin de la station ; à défaut, du bulletin du massif ;
 * à défaut encore, elle est estimée d'après les postes de mesure voisins.
 */
export const prepareStation = (
  station: Station,
  weather: StationBandWeather[],
  observation: StationObservation | undefined,
  posts: WeatherPostSeries[],
  snowPoints: SnowPoint[],
  today: string,
  massif?: MassifBulletin,
): PreparedStation => {
  let depthSource: StationForecast['depthSource'];
  const bands = (Object.keys(stationBands(station)) as BandId[]).flatMap(
    (band): PreparedBand[] => {
      const entry = weather.find(
        (item) => item.stationId === station.id && item.band === band,
      );
      if (!entry) return [];
      let observedDepth = observedDepthAt(entry.altM, observation);
      if (observedDepth) {
        depthSource = 'bulletin';
      } else {
        const fromMassif = bulletinDepthAt(massif, entry.altM);
        const estimate =
          fromMassif ?? estimateDepth(snowPoints, station.coords, entry.altM);
        if (estimate !== undefined) {
          observedDepth = { cm: estimate, date: today };
          depthSource = fromMassif === undefined ? 'posts' : 'massif';
        }
      }
      return [
        {
          band,
          altM: entry.altM,
          hours: applyBulletinWeather(
            applyObservedWeather(entry.hours, posts, entry.altM),
            massif,
            entry.altM,
          ),
          observedDepth,
          measuredDepth: measuredDepthNear(posts, entry.altM),
        },
      ];
    },
  );
  return { bands, depthSource };
};

const buildStationForecast = (
  station: Station,
  prepared: PreparedStation,
  observation: StationObservation | undefined,
  posts: WeatherPostSeries[],
  today: string,
  massif?: MassifBulletin,
): {
  forecast: StationForecast;
  history: { date: string; bands: Partial<Record<BandId, BandDay>> }[];
} => {
  const bandDays: Partial<Record<BandId, Record<string, BandDayWithSlots>>> =
    {};
  for (const entry of prepared.bands) {
    bandDays[entry.band] = buildBandDays(
      entry.altM,
      entry.hours,
      addDays(today, -HISTORY_DAYS),
      entry.observedDepth,
      today,
      entry.measuredDepth,
    );
  }

  const dates = [
    ...new Set(Object.values(bandDays).flatMap((days) => Object.keys(days))),
  ].sort();

  const scoreAll = (
    date: string,
    leadDays: number,
    bands: Partial<Record<BandId, BandDay>>,
  ): Partial<Record<Practice, PracticeScore>> => {
    const practices: Partial<Record<Practice, PracticeScore>> = {};
    for (const practice of PRACTICES) {
      const score = scorePractice({
        practice,
        station,
        date,
        leadDays,
        bands,
        observation,
        avalancheRisk: bulletinRiskOn(
          massif,
          date,
          bands.high?.altM ?? station.alt.high,
        ),
      });
      if (score) practices[practice] = score;
    }
    return practices;
  };

  const bandsOn = (date: string): Partial<Record<BandId, BandDay>> => {
    const bands: Partial<Record<BandId, BandDay>> = {};
    for (const [band, byDate] of Object.entries(bandDays)) {
      const entry = byDate[date];
      if (!entry) continue;
      const { slots: _slots, ...day } = entry;
      bands[band as BandId] = day;
    }
    return bands;
  };
  const history = dates
    .filter((date) => date < today)
    .map((date) => ({ date, bands: bandsOn(date) }));

  const days: DayForecast[] = dates
    .filter((date) => date >= today)
    .map((date) => {
      const bands: Partial<Record<BandId, BandDay>> = {};
      const slotBands: Partial<Record<BandId, BandDayWithSlots['slots']>> = {};
      for (const [band, byDate] of Object.entries(bandDays)) {
        const entry = byDate[date];
        if (!entry) continue;
        const { slots, ...day } = entry;
        const risk =
          bulletinRiskOn(massif, date, day.altM) ??
          (daysBetween(today, date) <= 1
            ? observation?.avalancheRisk?.max
            : undefined);
        bands[band as BandId] =
          risk === undefined ? day : { ...day, avalancheRisk: risk };
        slotBands[band as BandId] = slots;
      }
      const leadDays = daysBetween(today, date);
      const slotCount = Math.min(
        ...Object.values(slotBands).map((slots) => slots?.length ?? 0),
      );
      const slots: SlotForecast[] = [];
      for (let index = 0; index < slotCount; index += 1) {
        const atSlot: SlotForecast['bands'] = {};
        for (const [band, list] of Object.entries(slotBands)) {
          const slot = list?.[index];
          if (slot) atSlot[band as BandId] = slot;
        }
        const window = Object.values(atSlot)[0]?.window;
        if (window) {
          slots.push({
            window,
            bands: atSlot,
            practices: scoreAll(date, leadDays, atSlot),
          });
        }
      }
      const modelsDisagree = Object.values(bands).some(
        (band) => band.modelsDisagree,
      );
      return {
        date,
        leadDays,
        confidence: confidenceFor(leadDays, modelsDisagree),
        bands,
        practices: scoreAll(date, leadDays, bands),
        ...(slots.length > 0 ? { slots } : {}),
      };
    });

  const weatherPosts = posts.flatMap((post) => {
    const last = post.hours[post.hours.length - 1];
    return last
      ? [{ name: post.name, altM: post.altM, lastTime: last.time }]
      : [];
  });

  return {
    forecast: {
      stationId: station.id,
      observation,
      ...(prepared.depthSource ? { depthSource: prepared.depthSource } : {}),
      ...(weatherPosts.length > 0 ? { weatherPosts } : {}),
      days,
    },
    history,
  };
};

export interface ForecastArgs {
  stations: Station[];
  weather: StationBandWeather[];
  weatherFetchedAt: string;
  /** Heures de calcul des modèles lus */
  weatherRuns?: ModelRun[];
  observations?: Record<string, StationObservation>;
  observationsFetchedAt?: string;
  /** Relevés réels des postes météo, par station */
  posts?: Record<string, WeatherPostSeries[]>;
  postsFetchedAt?: string;
  /** Hauteurs de neige mesurées, pour les stations sans bulletin chiffré */
  snowPoints?: SnowPoint[];
  /** Bulletins d'avalanche Météo-France, par numéro de massif */
  massifs?: Record<string, MassifBulletin>;
  massifsFetchedAt?: string;
  /** Fiches descriptives des stations (skiradar.fr), par station */
  facts?: Record<string, StationFacts>;
  now: Date;
}

/** Calcule les prévisions et la fiche détaillée de chaque station. */
export const buildOutputs = (
  args: ForecastArgs,
): { forecast: Forecast; details: StationDetail[] } => {
  const today = parisDate(args.now);
  const sources: Forecast['sources'] = {
    'open-meteo': {
      fetchedAt: args.weatherFetchedAt,
      ...(args.weatherRuns && args.weatherRuns.length > 0
        ? { runs: args.weatherRuns }
        : {}),
    },
  };
  if (args.observationsFetchedAt) {
    sources.skipass = { fetchedAt: args.observationsFetchedAt };
  }
  if (args.massifsFetchedAt) {
    sources.bera = { fetchedAt: args.massifsFetchedAt };
  }
  if (args.postsFetchedAt) {
    sources['meteo-france-obs'] = { fetchedAt: args.postsFetchedAt };
  }
  const stations: StationForecast[] = [];
  const details: StationDetail[] = [];
  for (const station of args.stations) {
    const observation = args.observations?.[station.id];
    const posts = args.posts?.[station.id] ?? [];
    const massif = station.bera
      ? args.massifs?.[String(station.bera.id)]
      : undefined;
    const prepared = prepareStation(
      station,
      args.weather,
      observation,
      posts,
      args.snowPoints ?? [],
      today,
      massif,
    );
    const { forecast, history } = buildStationForecast(
      station,
      prepared,
      observation,
      posts,
      today,
      massif,
    );
    stations.push(forecast);
    const detail = buildStationDetail({
      stationId: station.id,
      prepared,
      posts,
      history,
      today,
      now: args.now,
      massif,
    });
    const facts = args.facts?.[station.id];
    details.push(facts ? { ...detail, facts } : detail);
  }
  return {
    forecast: {
      generatedAt: args.now.toISOString(),
      today,
      sources,
      stations,
    },
    details,
  };
};

export const buildForecast = (args: ForecastArgs): Forecast =>
  buildOutputs(args).forecast;
