import type { BandDay, HourlyInput, Surface } from '../types';
import { simulateSnowpack, type HourlySnow } from './snowpack';

const sum = (values: number[]): number =>
  values.reduce((total, value) => total + value, 0);
const mean = (values: number[]): number =>
  values.length === 0 ? 0 : sum(values) / values.length;
const round1 = (value: number): number => Math.round(value * 10) / 10;

const pickSurface = (args: {
  morning: HourlySnow;
  powderCm: number;
  windAffected: boolean;
  rainDayMm: number;
  tMaxDayC: number;
  tMeanDayC: number;
  sunFrac: number;
}): Surface => {
  const { morning, powderCm, windAffected } = args;
  if (args.rainDayMm >= 1) return 'rain';
  if (powderCm >= 10) return windAffected ? 'windPacked' : 'powder';
  if (powderCm >= 3) return 'freshPacked';
  if (morning.crust) {
    return args.tMaxDayC >= 3 && args.sunFrac >= 0.4 ? 'spring' : 'hard';
  }
  if (morning.wet || args.tMeanDayC > 2) return 'wet';
  return 'packed';
};

/**
 * Résume chaque journée complète à partir de `fromDate` pour une tranche
 * d'altitude. L'historique avant `fromDate` sert à initialiser l'état de la
 * neige (chutes récentes, regel).
 */
export const buildBandDays = (
  altM: number,
  hours: HourlyInput[],
  fromDate: string,
): Record<string, BandDay> => {
  const snow = simulateSnowpack(hours);
  const indexByTime = new Map(hours.map((hour, index) => [hour.time, index]));
  const dates = [...new Set(hours.map((hour) => hour.time.slice(0, 10)))];
  const days: Record<string, BandDay> = {};

  for (const date of dates) {
    if (date < fromDate) continue;
    const start = indexByTime.get(`${date}T00:00`);
    if (start === undefined || start + 17 >= hours.length) continue;

    const slice = <T>(items: T[], fromHour: number, toHour: number): T[] =>
      items.slice(Math.max(0, start + fromHour), start + toHour);

    const dayHours = slice(hours, 9, 16);
    const skiSnow = slice(snow, 8, 17);
    const morning = snow[start + 9];
    const midday = snow[start + 13];
    if (!morning || !midday || dayHours.length === 0) continue;

    const tMaxDayC = Math.max(...dayHours.map((hour) => hour.tempC));
    const tMeanDayC = mean(dayHours.map((hour) => hour.tempC));
    const sunFrac = Math.min(
      1,
      sum(dayHours.map((hour) => hour.sunshineS)) / (dayHours.length * 3600),
    );
    const rainDayMm = sum(skiSnow.map((hour) => hour.rainMm));
    const powderCm = Math.max(morning.powderCm, midday.powderCm);
    const windAffected = morning.windAffected || midday.windAffected;
    const depth = hours[start + 8]?.snowDepthM ?? null;
    const freezing = dayHours
      .map((hour) => hour.freezingLevelM)
      .filter((value): value is number => value !== null);

    days[date] = {
      altM,
      surface: pickSurface({
        morning,
        powderCm,
        windAffected,
        rainDayMm,
        tMaxDayC,
        tMeanDayC,
        sunFrac,
      }),
      powderCm: round1(powderCm),
      windAffected,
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
      tMaxDayC: round1(tMaxDayC),
      tMeanDayC: round1(tMeanDayC),
      gustMaxKmh: Math.round(Math.max(...dayHours.map((hour) => hour.gustKmh))),
      windMeanKmh: Math.round(mean(dayHours.map((hour) => hour.windKmh))),
      sunFrac: Math.round(sunFrac * 100) / 100,
      modelSnowDepthCm: depth === null ? null : Math.round(depth * 100),
      freezingLevelM:
        freezing.length === 0 ? null : Math.round(mean(freezing) / 50) * 50,
    };
  }
  return days;
};
