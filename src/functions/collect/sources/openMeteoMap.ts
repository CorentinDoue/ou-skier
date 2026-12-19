import {
  MAP_GRID,
  MAP_WINDOWS,
  gridPoints,
  gridWindow,
  type GridWeather,
  type GridWindow,
  type HourlyCell,
} from '@ski-planner/shared';

const ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
const DAILY = [
  'snowfall_sum',
  'weather_code',
  'sunshine_duration',
  'daylight_duration',
] as const;
/**
 * Heures de ski et créneaux : le ciel et la neige de la carte portent sur les
 * mêmes heures que ceux des stations, pas sur toute la journée.
 */
const HOURLY = [
  'snowfall',
  'rain',
  'precipitation',
  'sunshine_duration',
] as const;
const MAX_POINTS_PER_REQUEST = 100;
/**
 * Open-Meteo compte chaque point comme un appel et en accepte 600 par minute :
 * au-delà de quelques requêtes, on les espace.
 */
const PAUSE_MS = 11_000;
const CHUNKS_WITHOUT_PAUSE = 5;
/** Deux jours passés pour le cumul de neige fraîche du premier jour affiché. */
const PAST_DAYS = 2;
const FORECAST_DAYS = 7;

interface DailyLocation {
  elevation: number;
  daily: { time: string[] } & Record<string, (number | null)[]>;
  hourly?: { time: string[] } & Record<string, (number | null)[]>;
}

export const buildMapUrl = (points: { lat: number; lon: number }[]): string => {
  const params = new URLSearchParams({
    latitude: points.map((point) => point.lat).join(','),
    longitude: points.map((point) => point.lon).join(','),
    daily: DAILY.join(','),
    hourly: HOURLY.join(','),
    past_days: String(PAST_DAYS),
    forecast_days: String(FORECAST_DAYS),
    timezone: 'Europe/Paris',
  });
  return `${ENDPOINT}?${params.toString()}`;
};

/**
 * Prévisions sur la grille de la carte : chutes de neige et ciel, par jour et
 * sur les heures de ski.
 * Un seul modèle (le meilleur disponible par maille) : la carte donne une vue
 * d'ensemble, pas une note.
 */
export const fetchOpenMeteoMap = async (
  _stations: unknown,
  fetchImpl: typeof fetch = fetch,
  _now?: Date,
  pause: (ms: number) => Promise<void> = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<GridWeather> => {
  const points = gridPoints(MAP_GRID);
  const locations: DailyLocation[] = [];
  for (let start = 0; start < points.length; start += MAX_POINTS_PER_REQUEST) {
    const chunk = points.slice(start, start + MAX_POINTS_PER_REQUEST);
    const sent = start / MAX_POINTS_PER_REQUEST;
    // Dès le premier lot : la lecture des stations vient d'entamer la minute.
    if (sent % CHUNKS_WITHOUT_PAUSE === 0) {
      await pause(PAUSE_MS * CHUNKS_WITHOUT_PAUSE);
    }
    const response = await fetchImpl(buildMapUrl(chunk));
    if (!response.ok) {
      throw new Error(
        `Open-Meteo (carte) a répondu ${response.status} : ${await response.text()}`,
      );
    }
    const body = (await response.json()) as DailyLocation | DailyLocation[];
    const list = Array.isArray(body) ? body : [body];
    if (list.length !== chunk.length) {
      throw new Error(
        `Open-Meteo (carte) a renvoyé ${list.length} points pour ${chunk.length} demandés`,
      );
    }
    locations.push(...list);
  }
  const dates = locations[0]?.daily.time ?? [];
  const cells: HourlyCell[] = locations.map(({ hourly }) => ({
    time: hourly?.time ?? [],
    snowCm: hourly?.snowfall ?? [],
    rainMm: hourly?.rain ?? [],
    precipMm: hourly?.precipitation ?? [],
    sunshineS: hourly?.sunshine_duration ?? [],
  }));
  const windowsOn = (date: string): GridWindow[] =>
    MAP_WINDOWS.flatMap((window) => {
      const result = gridWindow(cells, date, window);
      return result ? [result] : [];
    });
  return {
    elevM: locations.map((location) => location.elevation),
    days: dates.map((date, day) => ({
      date,
      snowfallCm: locations.map(
        (location) => location.daily.snowfall_sum?.[day] ?? 0,
      ),
      weatherCode: locations.map(
        (location) => location.daily.weather_code?.[day] ?? 3,
      ),
      sunFrac: locations.map((location) => {
        const sun = location.daily.sunshine_duration?.[day] ?? 0;
        const daylight = location.daily.daylight_duration?.[day] ?? 0;
        return daylight > 0
          ? Math.round(Math.min(1, sun / daylight) * 100) / 100
          : 0;
      }),
      windows: windowsOn(date),
    })),
  };
};
