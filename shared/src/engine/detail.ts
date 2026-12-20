import { addDays } from '../time';
import type {
  BandDay,
  BandId,
  DetailSeries,
  MassifBulletin,
  PostDay,
  PostDetail,
  StationDetail,
  WeatherPostSeries,
} from '../types';
import type { PreparedBand, PreparedStation } from './forecast';
import { trackDepth } from './depth';
import { simulateSnowpack } from './snowpack';

/** Jours à venir (aujourd'hui compris) détaillés heure par heure. */
export const DETAIL_FORECAST_DAYS = 4;

const round1 = (value: number): number => Math.round(value * 10) / 10;

const buildSeries = (
  entry: PreparedBand,
  from: string,
  to: string,
): DetailSeries | undefined => {
  const snow = simulateSnowpack(entry.hours);
  const first = entry.hours.findIndex((hour) => hour.time >= `${from}T00:00`);
  if (first < 0) return undefined;
  const depths = trackDepth(
    entry.hours,
    snow,
    entry.observedDepth,
    entry.measuredDepth,
  );

  const series: DetailSeries = {
    altM: entry.altM,
    start: entry.hours[first]?.time ?? `${from}T00:00`,
    tempC: [],
    snowCm: [],
    rainMm: [],
    windKmh: [],
    gustKmh: [],
    sunPct: [],
    powderCm: [],
    freshCm: [],
    depthCm: [],
    cloudLayer: [],
    observedHours: 0,
  };
  for (let index = first; index < entry.hours.length; index += 1) {
    const hour = entry.hours[index];
    const state = snow[index];
    if (!hour || !state || hour.time >= `${to}T00:00`) break;
    series.tempC.push(round1(hour.tempC));
    series.snowCm.push(round1(state.snowCm));
    series.rainMm.push(round1(state.rainMm));
    series.windKmh.push(Math.round(hour.windKmh));
    series.gustKmh.push(Math.round(hour.gustKmh));
    series.sunPct.push(Math.round(Math.min(1, hour.sunshineS / 3600) * 100));
    series.powderCm.push(Math.round(state.powderCm));
    series.freshCm.push(Math.round(state.freshCm));
    series.depthCm.push(depths[index] ?? null);
    series.cloudLayer.push(hour.cloudLayer ?? '');
    if (hour.observed) series.observedHours = series.tempC.length;
  }
  return series;
};

const summarizePost = (post: WeatherPostSeries, from: string): PostDetail => {
  const byDate = new Map<string, PostDay>();
  const lows = new Map<string, number>();
  for (const hour of post.hours) {
    const date = hour.time.slice(0, 10);
    if (date < from) continue;
    const day = byDate.get(date) ?? { date };
    byDate.set(date, day);
    if (hour.tempC !== undefined) {
      day.tMinC = Math.min(day.tMinC ?? hour.tempC, hour.tempC);
      day.tMaxC = Math.max(day.tMaxC ?? hour.tempC, hour.tempC);
    }
    if (hour.precipMm !== undefined) {
      day.precipMm = round1((day.precipMm ?? 0) + hour.precipMm);
    }
    if (hour.gustKmh !== undefined) {
      day.gustMaxKmh = Math.max(day.gustMaxKmh ?? 0, hour.gustKmh);
    }
    if (hour.snowDepthCm !== undefined) {
      // Neige tombée dans la journée : hausse depuis le point bas du jour.
      const low = Math.min(
        lows.get(date) ?? hour.snowDepthCm,
        hour.snowDepthCm,
      );
      lows.set(date, low);
      day.freshCm = Math.max(day.freshCm ?? 0, hour.snowDepthCm - low);
      day.snowDepthCm = hour.snowDepthCm;
    }
  }
  const latest = post.hours[post.hours.length - 1];
  return {
    name: post.name,
    altM: post.altM,
    ...(latest ? { latest } : {}),
    days: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
};

/**
 * Rassemble tout ce qu'on sait d'une station pour sa fiche : séries horaires
 * des derniers jours (relevés réels) aux prochains (modèle), journées écoulées
 * rejouées, et relevés des postes météo.
 */
export const buildStationDetail = (args: {
  stationId: string;
  prepared: PreparedStation;
  posts: WeatherPostSeries[];
  history: { date: string; bands: Partial<Record<BandId, BandDay>> }[];
  today: string;
  now: Date;
  massif?: MassifBulletin;
}): StationDetail => {
  const { today, history } = args;
  const from = history[0]?.date ?? today;
  const to = addDays(today, DETAIL_FORECAST_DAYS);
  const series: StationDetail['series'] = {};
  for (const entry of args.prepared.bands) {
    const built = buildSeries(entry, from, to);
    if (built) series[entry.band] = built;
  }
  return {
    stationId: args.stationId,
    generatedAt: args.now.toISOString(),
    today,
    series,
    history,
    posts: args.posts.map((post) => summarizePost(post, from)),
    ...(args.massif ? { massif: args.massif } : {}),
  };
};
