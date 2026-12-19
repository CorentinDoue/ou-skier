import { stationBands, type Station } from '../stations';
import { daysBetween, parisDate } from '../time';
import {
  PRACTICES,
  type BandDay,
  type BandId,
  type Confidence,
  type DayForecast,
  type Forecast,
  type HourlyInput,
  type PracticeScore,
  type Practice,
  type SlotForecast,
  type StationForecast,
  type StationObservation,
  type WeatherPostSeries,
} from '../types';
import {
  buildBandDays,
  type BandDayWithSlots,
  type ObservedDepth,
} from './daily';
import { applyObservedWeather } from './observed';
import { scorePractice } from './score';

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

const buildStationForecast = (
  station: Station,
  weather: StationBandWeather[],
  observation: StationObservation | undefined,
  posts: WeatherPostSeries[],
  today: string,
): StationForecast => {
  const bandDays: Partial<Record<BandId, Record<string, BandDayWithSlots>>> =
    {};
  for (const band of Object.keys(stationBands(station)) as BandId[]) {
    const entry = weather.find(
      (item) => item.stationId === station.id && item.band === band,
    );
    if (entry) {
      bandDays[band] = buildBandDays(
        entry.altM,
        applyObservedWeather(entry.hours, posts, entry.altM),
        today,
        observedDepthAt(entry.altM, observation),
      );
    }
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
      });
      if (score) practices[practice] = score;
    }
    return practices;
  };

  const days: DayForecast[] = dates.map((date) => {
    const bands: Partial<Record<BandId, BandDay>> = {};
    const slotBands: Partial<Record<BandId, BandDayWithSlots['slots']>> = {};
    for (const [band, byDate] of Object.entries(bandDays)) {
      const entry = byDate[date];
      if (!entry) continue;
      const { slots, ...day } = entry;
      bands[band as BandId] = day;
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
    stationId: station.id,
    observation,
    ...(weatherPosts.length > 0 ? { weatherPosts } : {}),
    days,
  };
};

export const buildForecast = (args: {
  stations: Station[];
  weather: StationBandWeather[];
  weatherFetchedAt: string;
  observations?: Record<string, StationObservation>;
  observationsFetchedAt?: string;
  /** Relevés réels des postes météo, par station */
  posts?: Record<string, WeatherPostSeries[]>;
  postsFetchedAt?: string;
  now: Date;
}): Forecast => {
  const today = parisDate(args.now);
  const sources: Forecast['sources'] = {
    'open-meteo': { fetchedAt: args.weatherFetchedAt },
  };
  if (args.observationsFetchedAt) {
    sources.skipass = { fetchedAt: args.observationsFetchedAt };
  }
  if (args.postsFetchedAt) {
    sources['meteo-france-obs'] = { fetchedAt: args.postsFetchedAt };
  }
  return {
    generatedAt: args.now.toISOString(),
    today,
    sources,
    stations: args.stations.map((station) =>
      buildStationForecast(
        station,
        args.weather,
        args.observations?.[station.id],
        args.posts?.[station.id] ?? [],
        today,
      ),
    ),
  };
};
