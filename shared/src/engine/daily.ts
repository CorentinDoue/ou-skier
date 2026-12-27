import {
  MEMBER_MODELS,
  type BandDay,
  type BandSlot,
  type CloudLayer,
  type HourlyInput,
  type HourWindow,
  type ModelDisagreement,
  type ModelName,
  type Surface,
} from '../types';
import { daysBetween } from '../time';
import { trackDepth, type MeasuredDepth, type ObservedDepth } from './depth';
import { SNOW_PARAMS, simulateSnowpack, type HourlySnow } from './snowpack';
import { WEATHER, dayWeather } from './weather';

const sum = (values: number[]): number =>
  values.reduce((total, value) => total + value, 0);
const mean = (values: number[]): number =>
  values.length === 0 ? 0 : sum(values) / values.length;
const round1 = (value: number): number => Math.round(value * 10) / 10;
const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Écart entre modèles à partir duquel la journée est jugée incertaine. */
export const DISAGREEMENT = { sunFrac: 0.35, precipMm: 8 };

/**
 * Pluie (mm par heure de ski, en moyenne) : en dessous du premier seuil elle
 * est ignorée, au-dessus du second c'est de la pluie franche. Entre les deux,
 * la neige est simplement humide. Sur une journée de 9 heures : 1 mm et 3 mm.
 */
export const RAIN = { wetMmPerHour: 1 / 9, rainMmPerHour: 3 / 9 };

/** Neige récente (cm) à partir de laquelle la surface est « fraîche ». */
const FRESH_SURFACE_CM = 5;

/** Journée de ski, et ses trois créneaux détaillés à courte échéance. */
export const SKI_DAY: HourWindow = [8, 17];
export const SLOTS: HourWindow[] = [
  [8, 11],
  [11, 14],
  [14, 17],
];
/** Nombre de jours (aujourd'hui compris) pour lesquels les créneaux sont détaillés. */
export const SLOT_DAYS = 3;

const pickSurface = (args: {
  start: HourlySnow;
  end: HourlySnow;
  powderCm: number;
  rainMm: number;
  hours: number;
}): Surface => {
  const { start, end, powderCm } = args;
  if (args.rainMm >= RAIN.rainMmPerHour * args.hours) return 'rain';
  if (args.rainMm >= RAIN.wetMmPerHour * args.hours) return 'wet';
  if (powderCm >= 10) return 'powder';
  if (powderCm >= 3) return 'freshPacked';
  if (end.wetness >= SNOW_PARAMS.wetThreshold) {
    // Regelée au début puis ramollie : la neige de printemps. Sinon, pas de
    // regel : humide d'emblée.
    return start.crust || start.wetness === 0 ? 'spring' : 'wet';
  }
  if (start.wetness >= SNOW_PARAMS.wetThreshold) return 'wet';
  // Chute récente tombée humide : pas de la poudreuse, mais une neige fraîche.
  if (start.freshCm >= FRESH_SURFACE_CM) return 'freshPacked';
  if (start.crust || end.crust) return 'hard';
  return 'packed';
};

/** Cumul de chaque modèle sur une fenêtre, pour ceux qui la couvrent en entier. */
const memberTotals = (
  hours: HourlyInput[],
  variable: keyof typeof MEMBER_MODELS,
): { name: ModelName; value: number }[] =>
  MEMBER_MODELS[variable].flatMap((name, model) => {
    const values = hours.map((hour) => hour.members?.[variable][model] ?? null);
    return values.every((value) => value !== null)
      ? [{ name, value: sum(values) }]
      : [];
  });

/**
 * Grandeurs sur lesquelles les modèles divergent nettement. La mesure est la
 * même pour les trois pratiques ; chacune retient celle de la tranche qui la
 * représente (le fond pour le nordique, le haut des pistes pour l'alpin).
 */
const findDisagreements = (
  hours: HourlyInput[],
  window: HourWindow,
): ModelDisagreement[] => {
  const compare = (
    kind: ModelDisagreement['kind'],
    totals: { name: ModelName; value: number }[],
    used: number,
    threshold: number,
  ): ModelDisagreement[] => {
    const values = totals.map((total) => total.value);
    if (values.length < 2) return [];
    if (Math.max(...values) - Math.min(...values) < threshold) return [];
    return [
      {
        kind,
        window,
        models: totals.map(({ name, value }) => ({
          name,
          value: round1(value),
        })),
        used: round1(used),
      },
    ];
  };
  return [
    ...compare(
      'sun',
      memberTotals(hours, 'sunshineS').map(({ name, value }) => ({
        name,
        value: value / 3600,
      })),
      sum(hours.map((hour) => hour.sunshineS)) / 3600,
      DISAGREEMENT.sunFrac * hours.length,
    ),
    ...compare(
      'precip',
      memberTotals(hours, 'precipMm'),
      sum(hours.map((hour) => hour.precipMm)),
      DISAGREEMENT.precipMm,
    ),
  ];
};

/** Position la plus fréquente par rapport aux nuages sur une fenêtre. */
const dominantCloudLayer = (hours: HourlyInput[]): CloudLayer | undefined => {
  const counts = new Map<CloudLayer, number>();
  for (const hour of hours) {
    if (hour.cloudLayer) {
      counts.set(hour.cloudLayer, (counts.get(hour.cloudLayer) ?? 0) + 1);
    }
  }
  // Une position n'est retenue que si elle vaut pour la plupart des heures :
  // une heure dans les nuages ne fait pas un créneau dans les nuages.
  const [layer, count] =
    [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
  return layer && count !== undefined && count > hours.length / 2
    ? layer
    : undefined;
};

export type BandDayWithSlots = BandDay & { slots?: BandSlot[] };

/**
 * Résume chaque journée complète à partir de `fromDate` pour une tranche
 * d'altitude, et détaille trois créneaux pour les premiers jours.
 * L'historique avant `fromDate` sert à initialiser l'état de la neige
 * (chutes récentes, froid accumulé, regel).
 */
export const buildBandDays = (
  altM: number,
  hours: HourlyInput[],
  fromDate: string,
  observedDepth?: ObservedDepth,
  /** Premier jour détaillé en créneaux (par défaut `fromDate`) */
  slotsFrom: string = fromDate,
  /** Hauteurs mesurées par un poste voisin, pour suivre l'évolution réelle */
  measured: MeasuredDepth[] = [],
): Record<string, BandDayWithSlots> => {
  const snow = simulateSnowpack(hours);
  const depths = trackDepth(hours, snow, observedDepth, measured);
  const indexByTime = new Map(hours.map((hour, index) => [hour.time, index]));
  const dates = [
    ...new Set(hours.map((hour) => hour.time.slice(0, 10))),
  ].filter((date) => date >= fromDate);
  const days: Record<string, BandDayWithSlots> = {};

  /**
   * Résume une fenêtre de ski : `weatherWindow` pour la météo, `window` pour
   * la neige et la pluie.
   */
  const summarize = (
    start: number,
    window: HourWindow,
    weatherWindow: HourWindow,
  ): BandDay | undefined => {
    const slice = <T>(items: T[], fromHour: number, toHour: number): T[] =>
      items.slice(Math.max(0, start + fromHour), start + toHour);
    const [from, to] = window;
    const weatherHours = slice(hours, weatherWindow[0], weatherWindow[1]);
    const windowSnow = slice(snow, from, to);
    const stateStart = snow[start + weatherWindow[0]];
    const stateEnd = snow[start + Math.min(to - 1, weatherWindow[0] + 4)];
    const atEight = snow[start + SKI_DAY[0]];
    if (!stateStart || !stateEnd || !atEight) return undefined;
    if (weatherHours.length < weatherWindow[1] - weatherWindow[0]) {
      return undefined;
    }

    const sunFrac = Math.min(
      1,
      sum(weatherHours.map((hour) => hour.sunshineS)) /
        (weatherHours.length * 3600),
    );
    const rainMm = sum(windowSnow.map((hour) => hour.rainMm));
    const powderCm = Math.max(stateStart.powderCm, stateEnd.powderCm);
    const freezing = weatherHours
      .map((hour) => hour.freezingLevelM)
      .filter((value): value is number => value !== null);
    const alpine = dayWeather('alpine', weatherHours, weatherWindow[0]);
    const nordic = dayWeather('nordic', weatherHours, weatherWindow[0]);
    const disagreements = findDisagreements(weatherHours, weatherWindow);
    const cloudLayer = dominantCloudLayer(weatherHours);

    return {
      altM,
      surface: pickSurface({
        start: stateStart,
        end: stateEnd,
        powderCm,
        rainMm,
        hours: to - from,
      }),
      powderCm: round1(powderCm),
      // Perdue si elle s'humidifie en cours de journée.
      coldCm: round1(Math.min(stateStart.coldCm, stateEnd.coldCm)),
      drift: round2(Math.max(stateStart.drift, stateEnd.drift)),
      wetness: round2(stateEnd.wetness),
      snow24hCm: round1(sum(slice(snow, -16, 8).map((hour) => hour.snowCm))),
      snow72hCm: round1(sum(slice(snow, -64, 8).map((hour) => hour.snowCm))),
      // Neige tombée depuis le damage du matin jusqu'à la fin de la fenêtre.
      snowDayCm: round1(
        sum(slice(snow, SKI_DAY[0], to).map((hour) => hour.snowCm)),
      ),
      rainDayMm: round1(rainMm),
      precipDayMm: round1(sum(slice(hours, from, to).map((h) => h.precipMm))),
      tMinNightC: round1(
        Math.min(...slice(hours, 0, 9).map((hour) => hour.tempC)),
      ),
      tMaxDayC: round1(Math.max(...weatherHours.map((hour) => hour.tempC))),
      tMeanDayC: round1(mean(weatherHours.map((hour) => hour.tempC))),
      gustMaxKmh: Math.round(
        Math.max(...weatherHours.map((hour) => hour.gustKmh)),
      ),
      windMeanKmh: Math.round(mean(weatherHours.map((hour) => hour.windKmh))),
      sunFrac: round2(sunFrac),
      depthCm: depths[start + SKI_DAY[0]] ?? null,
      freezingLevelM:
        freezing.length === 0 ? null : Math.round(mean(freezing) / 50) * 50,
      weather: { alpine: alpine.score, nordic: nordic.score },
      bestWindow: { alpine: alpine.bestWindow, nordic: nordic.bestWindow },
      modelsDisagree: disagreements.length > 0,
      ...(disagreements.length > 0 ? { disagreements } : {}),
      ...(cloudLayer ? { cloudLayer } : {}),
    };
  };

  dates.forEach((date) => {
    const dayIndex = daysBetween(slotsFrom, date);
    const start = indexByTime.get(`${date}T00:00`);
    if (start === undefined || start + SKI_DAY[1] >= hours.length) return;
    const day = summarize(start, SKI_DAY, WEATHER.dayHours);
    if (!day) return;
    days[date] = day;
    if (dayIndex < 0 || dayIndex >= SLOT_DAYS) return;
    const slots = SLOTS.flatMap((window): BandSlot[] => {
      const slot = summarize(start, window, window);
      return slot ? [{ ...slot, window }] : [];
    });
    if (slots.length === SLOTS.length) days[date] = { ...day, slots };
  });
  return days;
};
