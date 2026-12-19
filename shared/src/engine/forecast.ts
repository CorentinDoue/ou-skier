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
} from '../types';
import { buildBandDays } from './daily';
import { scorePractice } from './score';

/** Météo horaire d'une station sur une tranche d'altitude. */
export interface StationBandWeather {
  stationId: string;
  band: BandId;
  altM: number;
  hours: HourlyInput[];
}

export const confidenceFor = (leadDays: number): Confidence => {
  if (leadDays <= 2) return 'high';
  if (leadDays <= 5) return 'medium';
  if (leadDays <= 9) return 'low';
  return 'trend';
};

const buildStationForecast = (
  station: Station,
  weather: StationBandWeather[],
  today: string,
): StationForecast => {
  const bandDays: Partial<Record<BandId, Record<string, BandDay>>> = {};
  for (const band of Object.keys(stationBands(station)) as BandId[]) {
    const entry = weather.find(
      (item) => item.stationId === station.id && item.band === band,
    );
    if (entry) bandDays[band] = buildBandDays(entry.altM, entry.hours, today);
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
    const practices: Partial<Record<Practice, PracticeScore>> = {};
    for (const practice of PRACTICES) {
      const score = scorePractice({ practice, station, date, bands });
      if (score) practices[practice] = score;
    }
    const leadDays = daysBetween(today, date);
    return {
      date,
      leadDays,
      confidence: confidenceFor(leadDays),
      bands,
      practices,
    };
  });

  return { stationId: station.id, days };
};

export const buildForecast = (args: {
  stations: Station[];
  weather: StationBandWeather[];
  weatherFetchedAt: string;
  now: Date;
}): Forecast => {
  const today = parisDate(args.now);
  return {
    generatedAt: args.now.toISOString(),
    today,
    sources: { 'open-meteo': { fetchedAt: args.weatherFetchedAt } },
    stations: args.stations.map((station) =>
      buildStationForecast(station, args.weather, today),
    ),
  };
};
