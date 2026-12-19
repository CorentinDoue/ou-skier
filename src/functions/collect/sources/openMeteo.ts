import {
  stationBands,
  type BandId,
  type HourlyInput,
  type Station,
  type StationBandWeather,
} from '@ski-planner/shared';

const ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
const HOURLY_VARIABLES = [
  'temperature_2m',
  'wet_bulb_temperature_2m',
  'precipitation',
  'freezing_level_height',
  'cloud_cover',
  'cloud_cover_low',
  'wind_speed_10m',
  'wind_gusts_10m',
  'sunshine_duration',
  'shortwave_radiation',
] as const;
/**
 * Modèles moyennés heure par heure. Aucun n'est fiable seul en montagne :
 * Météo-France (AROME/ARPEGE) est le plus fin mais s'arrête à 4 jours, ICON
 * à 7 jours, le modèle européen va jusqu'à 15 jours.
 */
export const MODELS = [
  'meteofrance_seamless',
  'icon_seamless',
  'ecmwf_ifs025',
] as const;
/** Jours passés récupérés pour initialiser l'état de la neige. */
const PAST_DAYS = 10;
const FORECAST_DAYS = 16;
const MAX_POINTS_PER_REQUEST = 20;

type Variable = (typeof HOURLY_VARIABLES)[number];

interface OpenMeteoLocation {
  hourly: { time: string[] } & Record<string, (number | null)[]>;
}

interface Point {
  stationId: string;
  band: BandId;
  altM: number;
  lat: number;
  lon: number;
}

export const stationPoints = (stations: Station[]): Point[] =>
  stations.flatMap((station) =>
    Object.entries(stationBands(station)).map(([band, altM]) => ({
      stationId: station.id,
      band: band as BandId,
      altM,
      lat: station.coords.lat,
      lon: station.coords.lon,
    })),
  );

export const buildUrl = (points: Point[]): string => {
  const params = new URLSearchParams({
    latitude: points.map((point) => point.lat).join(','),
    longitude: points.map((point) => point.lon).join(','),
    // L'altitude demandée sert à corriger la température de la maille du modèle.
    elevation: points.map((point) => point.altM).join(','),
    hourly: HOURLY_VARIABLES.join(','),
    models: MODELS.join(','),
    past_days: String(PAST_DAYS),
    forecast_days: String(FORECAST_DAYS),
    timezone: 'Europe/Paris',
    wind_speed_unit: 'kmh',
  });
  return `${ENDPOINT}?${params.toString()}`;
};

const round = (value: number, digits: number): number => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

export const toHourlyInputs = (location: OpenMeteoLocation): HourlyInput[] => {
  const { hourly } = location;
  /** Valeur de chaque modèle pour une variable à une heure donnée. */
  const members = (variable: Variable, index: number): (number | null)[] =>
    MODELS.map((model) => hourly[`${variable}_${model}`]?.[index] ?? null);
  const mean = (variable: Variable, index: number): number | null => {
    const values = members(variable, index).filter(
      (value): value is number => value !== null,
    );
    if (values.length === 0) return null;
    return values.reduce((total, value) => total + value, 0) / values.length;
  };

  return hourly.time.flatMap((time, index): HourlyInput[] => {
    const tempC = mean('temperature_2m', index);
    // Au-delà de l'horizon de tous les modèles, on s'arrête là.
    if (tempC === null) return [];
    const windKmh = mean('wind_speed_10m', index) ?? 0;
    const freezing = mean('freezing_level_height', index);
    return [
      {
        time,
        tempC: round(tempC, 1),
        wetBulbC: round(mean('wet_bulb_temperature_2m', index) ?? tempC, 1),
        precipMm: round(mean('precipitation', index) ?? 0, 2),
        windKmh: round(windKmh, 0),
        gustKmh: round(mean('wind_gusts_10m', index) ?? windKmh * 1.6, 0),
        cloudPct: round(mean('cloud_cover', index) ?? 0, 0),
        cloudLowPct: round(mean('cloud_cover_low', index) ?? 0, 0),
        sunshineS: round(mean('sunshine_duration', index) ?? 0, 0),
        swRadWm2: round(mean('shortwave_radiation', index) ?? 0, 0),
        freezingLevelM: freezing === null ? null : round(freezing, 0),
        members: {
          sunshineS: members('sunshine_duration', index),
          precipMm: members('precipitation', index),
        },
      },
    ];
  });
};

/** Récupère la météo horaire de toutes les tranches d'altitude des stations. */
export const fetchOpenMeteo = async (
  stations: Station[],
  fetchImpl: typeof fetch = fetch,
): Promise<StationBandWeather[]> => {
  const points = stationPoints(stations);
  const weather: StationBandWeather[] = [];
  for (let start = 0; start < points.length; start += MAX_POINTS_PER_REQUEST) {
    const chunk = points.slice(start, start + MAX_POINTS_PER_REQUEST);
    const response = await fetchImpl(buildUrl(chunk));
    if (!response.ok) {
      throw new Error(
        `Open-Meteo a répondu ${response.status} : ${await response.text()}`,
      );
    }
    const body = (await response.json()) as
      OpenMeteoLocation | OpenMeteoLocation[];
    const locations = Array.isArray(body) ? body : [body];
    if (locations.length !== chunk.length) {
      throw new Error(
        `Open-Meteo a renvoyé ${locations.length} points pour ${chunk.length} demandés`,
      );
    }
    chunk.forEach((point, index) => {
      weather.push({
        stationId: point.stationId,
        band: point.band,
        altM: point.altM,
        hours: toHourlyInputs(locations[index] as OpenMeteoLocation),
      });
    });
  }
  return weather;
};
