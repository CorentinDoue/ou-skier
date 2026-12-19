import type { BandDay, HourlyInput, Surface } from '../types';
import { SNOW_PARAMS, simulateSnowpack, type HourlySnow } from './snowpack';
import { WEATHER, dayWeather } from './weather';

const sum = (values: number[]): number =>
  values.reduce((total, value) => total + value, 0);
const mean = (values: number[]): number =>
  values.length === 0 ? 0 : sum(values) / values.length;
const round1 = (value: number): number => Math.round(value * 10) / 10;
const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Hauteur de neige mesurée à une date, pour caler l'estimation. */
export interface ObservedDepth {
  cm: number;
  date: string;
}

/** Écart entre modèles à partir duquel la journée est jugée incertaine. */
export const DISAGREEMENT = { sunFrac: 0.35, precipMm: 8 };

/**
 * Pluie pendant la journée de ski (mm) : en dessous du premier seuil elle est
 * ignorée, au-dessus du second c'est une journée de pluie. Entre les deux, la
 * neige est simplement humide.
 */
export const RAIN_DAY = { wetMm: 1, rainMm: 3 };

/** Neige récente (cm) à partir de laquelle la surface est « fraîche ». */
const FRESH_SURFACE_CM = 5;

const pickSurface = (args: {
  morning: HourlySnow;
  midday: HourlySnow;
  powderCm: number;
  rainDayMm: number;
}): Surface => {
  const { morning, midday, powderCm } = args;
  if (args.rainDayMm >= RAIN_DAY.rainMm) return 'rain';
  if (args.rainDayMm >= RAIN_DAY.wetMm) return 'wet';
  if (powderCm >= 10) return 'powder';
  if (powderCm >= 3) return 'freshPacked';
  if (midday.wetness >= SNOW_PARAMS.wetThreshold) {
    // Regelée le matin puis ramollie : la neige de printemps. Sinon, pas de
    // regel nocturne : humide dès le matin.
    return morning.crust || morning.wetness === 0 ? 'spring' : 'wet';
  }
  if (morning.wetness >= SNOW_PARAMS.wetThreshold) return 'wet';
  // Chute récente tombée humide : pas de la poudreuse, mais une neige fraîche.
  if (morning.freshCm >= FRESH_SURFACE_CM) return 'freshPacked';
  if (morning.crust || midday.crust) return 'hard';
  return 'packed';
};

/** Plus grand écart entre modèles sur le total d'une variable dans la journée. */
const memberRange = (
  dayHours: HourlyInput[],
  pick: (members: NonNullable<HourlyInput['members']>) => (number | null)[],
): number => {
  const count = Math.max(
    0,
    ...dayHours.map((hour) => (hour.members ? pick(hour.members).length : 0)),
  );
  const totals: number[] = [];
  for (let model = 0; model < count; model += 1) {
    const values = dayHours.map((hour) =>
      hour.members ? (pick(hour.members)[model] ?? null) : null,
    );
    if (values.every((value) => value !== null)) {
      totals.push(sum(values as number[]));
    }
  }
  return totals.length < 2 ? 0 : Math.max(...totals) - Math.min(...totals);
};

/**
 * Résume chaque journée complète à partir de `fromDate` pour une tranche
 * d'altitude. L'historique avant `fromDate` sert à initialiser l'état de la
 * neige (chutes récentes, froid accumulé, regel).
 */
export const buildBandDays = (
  altM: number,
  hours: HourlyInput[],
  fromDate: string,
  observedDepth?: ObservedDepth,
): Record<string, BandDay> => {
  const snow = simulateSnowpack(hours);
  const indexByTime = new Map(hours.map((hour, index) => [hour.time, index]));
  const dates = [...new Set(hours.map((hour) => hour.time.slice(0, 10)))];
  const days: Record<string, BandDay> = {};
  const [firstHour, lastHour] = WEATHER.dayHours;

  const observedIndex = observedDepth
    ? (indexByTime.get(`${observedDepth.date}T08:00`) ?? 0)
    : 0;
  const observedDelta = snow[observedIndex]?.depthDeltaCm ?? 0;

  for (const date of dates) {
    if (date < fromDate) continue;
    const start = indexByTime.get(`${date}T00:00`);
    if (start === undefined || start + 17 >= hours.length) continue;

    const slice = <T>(items: T[], fromHour: number, toHour: number): T[] =>
      items.slice(Math.max(0, start + fromHour), start + toHour);

    const dayHours = slice(hours, firstHour, lastHour);
    const skiSnow = slice(snow, 8, 17);
    const morning = snow[start + 9];
    const midday = snow[start + 13];
    const atEight = snow[start + 8];
    if (!morning || !midday || !atEight || dayHours.length === 0) continue;

    const sunFrac = Math.min(
      1,
      sum(dayHours.map((hour) => hour.sunshineS)) / (dayHours.length * 3600),
    );
    const rainDayMm = sum(skiSnow.map((hour) => hour.rainMm));
    const powderCm = Math.max(morning.powderCm, midday.powderCm);
    const freezing = dayHours
      .map((hour) => hour.freezingLevelM)
      .filter((value): value is number => value !== null);
    const alpine = dayWeather('alpine', dayHours);
    const nordic = dayWeather('nordic', dayHours);
    const sunRange =
      memberRange(dayHours, (members) => members.sunshineS) /
      (dayHours.length * 3600);
    const precipRange = memberRange(dayHours, (members) => members.precipMm);

    days[date] = {
      altM,
      surface: pickSurface({ morning, midday, powderCm, rainDayMm }),
      powderCm: round1(powderCm),
      drift: round2(Math.max(morning.drift, midday.drift)),
      wetness: round2(midday.wetness),
      snow24hCm: round1(sum(slice(snow, -16, 8).map((hour) => hour.snowCm))),
      snow72hCm: round1(sum(slice(snow, -64, 8).map((hour) => hour.snowCm))),
      snowDayCm: round1(sum(skiSnow.map((hour) => hour.snowCm))),
      rainDayMm: round1(rainDayMm),
      precipDayMm: round1(
        sum(slice(hours, 8, 17).map((hour) => hour.precipMm)),
      ),
      tMinNightC: round1(
        Math.min(...slice(hours, 0, 9).map((hour) => hour.tempC)),
      ),
      tMaxDayC: round1(Math.max(...dayHours.map((hour) => hour.tempC))),
      tMeanDayC: round1(mean(dayHours.map((hour) => hour.tempC))),
      gustMaxKmh: Math.round(Math.max(...dayHours.map((hour) => hour.gustKmh))),
      windMeanKmh: Math.round(mean(dayHours.map((hour) => hour.windKmh))),
      sunFrac: round2(sunFrac),
      depthCm: observedDepth
        ? Math.max(
            0,
            Math.round(observedDepth.cm + atEight.depthDeltaCm - observedDelta),
          )
        : null,
      freezingLevelM:
        freezing.length === 0 ? null : Math.round(mean(freezing) / 50) * 50,
      weather: { alpine: alpine.score, nordic: nordic.score },
      bestWindow: { alpine: alpine.bestWindow, nordic: nordic.bestWindow },
      modelsDisagree:
        sunRange >= DISAGREEMENT.sunFrac ||
        precipRange >= DISAGREEMENT.precipMm,
    };
  }
  return days;
};
