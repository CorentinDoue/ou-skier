import {
  SKY_LABEL,
  parisParts,
  type DetailSeries,
  type SkyKind,
} from '@ou-skier/shared';

/**
 * Ciel d'une heure : celui d'une journée, ou la nuit. Le moteur ne la connaît
 * pas : ses ciels valent pour les heures de ski.
 */
export type HourSky = SkyKind | 'night';

export const HOUR_SKY_LABEL: Record<HourSky, string> = {
  ...SKY_LABEL,
  night: 'Nuit',
};

const RAD = Math.PI / 180;
const HOUR_MS = 3_600_000;

/** Le milieu des Alpes suivies : d'un bout à l'autre, dix minutes d'écart. */
const LAT = 45.2;
const LON = 6.4;

/** Lever et coucher du soleil, en heures de Paris (8,25 pour 8 h 15). */
const daylight = (date: string): [sunrise: number, sunset: number] => {
  const noon = Date.parse(`${date}T12:00:00Z`);
  const day =
    (noon - Date.parse(`${date.slice(0, 4)}-01-01T12:00:00Z`)) / 864e5;
  const declination =
    -23.44 * RAD * Math.cos(((2 * Math.PI) / 365) * (day + 1 + 10));
  const half =
    Math.acos(-Math.tan(LAT * RAD) * Math.tan(declination)) / (15 * RAD);
  // Heure d'été comprise : ce que lit une horloge de Paris à midi UTC.
  const middle = parisParts(new Date(noon)).hour - LON / 15;
  return [middle - half, middle + half];
};

/** Déjà calculés : les graphiques redemandent chaque heure à chaque survol. */
const known = new Map<string, [number, number]>();

/** Vrai quand le soleil est couché au milieu de cette heure (heure de Paris). */
export const isNight = (date: string, hour: number): boolean => {
  const [sunrise, sunset] = known.get(date) ?? daylight(date);
  known.set(date, [sunrise, sunset]);
  return hour + 0.5 < sunrise || hour + 0.5 > sunset;
};

/**
 * Ciel d'une heure d'une série : précipitations (dès 0,3 cm ou 0,3 mm dans
 * l'heure), puis position dans les nuages, puis part de soleil. La nuit n'a pas
 * de soleil : ce n'est pas pour autant un ciel couvert.
 */
export const hourSky = (
  series: Pick<
    DetailSeries,
    'start' | 'snowCm' | 'rainMm' | 'cloudLayer' | 'sunPct'
  >,
  index: number,
): HourSky => {
  if ((series.snowCm[index] ?? 0) >= 0.3) return 'snow';
  if ((series.rainMm[index] ?? 0) >= 0.3) return 'rain';
  const layer = series.cloudLayer[index];
  if (layer === 'in') return 'fog';
  const time = new Date(
    Date.parse(`${series.start}:00Z`) + index * HOUR_MS,
  ).toISOString();
  if (isNight(time.slice(0, 10), Number(time.slice(11, 13)))) {
    return layer === 'below' ? 'cloud' : 'night';
  }
  if (layer === 'above') return 'above';
  const sun = series.sunPct[index] ?? 0;
  return sun >= 70 ? 'sun' : sun >= 25 ? 'partly' : 'cloud';
};
