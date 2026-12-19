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
  'precipitation',
  'snow_depth',
  'freezing_level_height',
  'cloud_cover',
  'wind_speed_10m',
  'wind_gusts_10m',
  'sunshine_duration',
] as const;
/** Jours passés récupérés pour initialiser l'état de la neige. */
const PAST_DAYS = 10;
const FORECAST_DAYS = 16;
const MAX_POINTS_PER_REQUEST = 40;

type Variable = (typeof HOURLY_VARIABLES)[number];

interface OpenMeteoLocation {
  elevation: number;
  hourly: { time: string[] } & Record<Variable, (number | null)[]>;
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
    past_days: String(PAST_DAYS),
    forecast_days: String(FORECAST_DAYS),
    timezone: 'Europe/Paris',
    wind_speed_unit: 'kmh',
  });
  return `${ENDPOINT}?${params.toString()}`;
};

export const toHourlyInputs = (location: OpenMeteoLocation): HourlyInput[] => {
  const { hourly } = location;
  return hourly.time.flatMap((time, index): HourlyInput[] => {
    const tempC = hourly.temperature_2m[index];
    // Au-delà de l'horizon d'un modèle, les valeurs sont nulles : on s'arrête là.
    if (tempC === null || tempC === undefined) return [];
    const windKmh = hourly.wind_speed_10m[index] ?? 0;
    return [
      {
        time,
        tempC,
        precipMm: hourly.precipitation[index] ?? 0,
        windKmh,
        gustKmh: hourly.wind_gusts_10m[index] ?? windKmh * 1.6,
        cloudPct: hourly.cloud_cover[index] ?? 0,
        sunshineS: hourly.sunshine_duration[index] ?? 0,
        snowDepthM: hourly.snow_depth[index] ?? null,
        freezingLevelM: hourly.freezing_level_height[index] ?? null,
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
