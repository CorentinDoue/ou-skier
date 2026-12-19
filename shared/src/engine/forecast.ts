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
  type StationForecast,
  type StationObservation,
} from '../types';
import { buildBandDays, type ObservedDepth } from './daily';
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
  today: string,
): StationForecast => {
  const bandDays: Partial<Record<BandId, Record<string, BandDay>>> = {};
  for (const band of Object.keys(stationBands(station)) as BandId[]) {
    const entry = weather.find(
      (item) => item.stationId === station.id && item.band === band,
    );
    if (entry) {
      bandDays[band] = buildBandDays(
        entry.altM,
        entry.hours,
        today,
        observedDepthAt(entry.altM, observation),
      );
    }
  }

  const dates = [
    ...new Set(Object.values(bandDays).flatMap((days) => Object.keys(days))),
  ].sort();

  const days: DayForecast[] = dates.map((date) => {
    const bands: Partial<Record<BandId, BandDay>> = {};
    for (const [band, byDate] of Object.entries(bandDays)) {
      const day = byDate[date];
      if (day) bands[band as BandId] = day;
    }
    const leadDays = daysBetween(today, date);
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
    const modelsDisagree = Object.values(bands).some(
      (band) => band.modelsDisagree,
    );
    return {
      date,
      leadDays,
      confidence: confidenceFor(leadDays, modelsDisagree),
      bands,
      practices,
    };
  });

  return { stationId: station.id, observation, days };
};

export const buildForecast = (args: {
  stations: Station[];
  weather: StationBandWeather[];
  weatherFetchedAt: string;
  observations?: Record<string, StationObservation>;
  observationsFetchedAt?: string;
  now: Date;
}): Forecast => {
  const today = parisDate(args.now);
  const sources: Forecast['sources'] = {
    'open-meteo': { fetchedAt: args.weatherFetchedAt },
  };
  if (args.observationsFetchedAt) {
    sources.skipass = { fetchedAt: args.observationsFetchedAt };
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
        today,
      ),
    ),
  };
};
