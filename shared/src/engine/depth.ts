import type { HourlyInput } from '../types';
import type { HourlySnow } from './snowpack';

/** Hauteur de neige de référence à une date, pour caler l'estimation. */
export interface ObservedDepth {
  cm: number;
  date: string;
}

/** Hauteur de neige mesurée par un poste, heure par heure. */
export interface MeasuredDepth {
  time: string;
  cm: number;
}

/** Réglages du tri des hauteurs mesurées, calés sur deux hivers de relevés. */
export const DEPTH_FILTER = {
  /** Variation admise sans vérification d'une heure à la suivante (cm) */
  maxStepCm: 20,
  /** Variation admise en plus par heure sans mesure (cm) */
  extraPerHourCm: 5,
  /** Délai dans lequel un retour au niveau d'avant trahit une erreur (h) */
  confirmHours: 6,
};

const hoursBetween = (from: string, to: string): number =>
  (Date.parse(`${to}Z`) - Date.parse(`${from}Z`)) / 3_600_000;

/**
 * Écarte les hauteurs de neige aberrantes d'un poste (le capteur saute).
 *
 * Un saut n'est pas faux en soi : une grosse chute ou un dépôt de vent peut
 * dépasser 20 cm en une heure. Ce qui les distingue est la suite : la vraie
 * neige reste, l'erreur revient au niveau d'avant. Une hausse n'est donc
 * écartée qu'une fois la redescente mesurée, dans les six heures. En fin de
 * série elle est gardée : mieux vaut montrer un pic faux jusqu'à la lecture
 * suivante que cacher une forte arrivée de neige. Une chute brutale du capteur
 * en fin de série, elle, attend d'être confirmée. La règle vaut pour les trois
 * pratiques, qui partagent cette hauteur.
 *
 * Les mesures doivent être dans l'ordre chronologique.
 */
export const dropDepthSpikes = (measured: MeasuredDepth[]): MeasuredDepth[] => {
  const { maxStepCm, extraPerHourCm, confirmHours } = DEPTH_FILTER;
  const [first] = measured;
  if (!first) return [];
  // Niveau de départ : la médiane, au cas où la première mesure serait fausse.
  const start = measured
    .slice(0, 5)
    .map((item) => item.cm)
    .sort((a, b) => a - b);
  let sure: MeasuredDepth = {
    time: first.time,
    cm: start[Math.floor(start.length / 2)] ?? first.cm,
  };

  const kept: MeasuredDepth[] = [];
  let index = 0;
  while (index < measured.length) {
    const item = measured[index] as MeasuredDepth;
    const jump = Math.abs(item.cm - sure.cm);
    const gap = Math.max(1, hoursBetween(sure.time, item.time));
    if (jump > maxStepCm + extraPerHourCm * (gap - 1)) {
      // Première mesure revenue plus près de l'ancien niveau que du nouveau.
      const back = measured.findIndex(
        (next, position) =>
          position > index && Math.abs(next.cm - sure.cm) < jump / 2,
      );
      const returned = measured[back];
      if (returned && hoursBetween(item.time, returned.time) <= confirmHours) {
        index = back;
        // Le retour fait foi : il peut différer un peu du niveau d'avant.
        sure = returned;
        continue;
      }
      // Fin de série : une baisse brutale n'a pas encore tenu assez longtemps.
      const last = measured[measured.length - 1] as MeasuredDepth;
      const falling = item.cm < sure.cm;
      if (
        falling &&
        !returned &&
        hoursBetween(item.time, last.time) < confirmHours
      ) {
        break;
      }
    }
    kept.push(item);
    sure = item;
    index += 1;
  }
  return kept;
};

/**
 * Hauteur de neige heure par heure à une tranche d'altitude.
 *
 * Le niveau vient de la hauteur de référence (bulletin). L'évolution vient,
 * pour le passé, des variations réellement mesurées par un poste voisin, et
 * pour la suite du modèle (chutes, tassement, fonte). Le poste n'est pas à la
 * même altitude : ses variations sont mises à l'échelle de la tranche.
 */
export const trackDepth = (
  hours: HourlyInput[],
  snow: HourlySnow[],
  observed: ObservedDepth | undefined,
  measured: MeasuredDepth[] = [],
): (number | null)[] => {
  if (!observed) return hours.map(() => null);
  const delta = (index: number): number => snow[index]?.depthDeltaCm ?? 0;
  const reference = Math.max(
    0,
    hours.findIndex((hour) => hour.time === `${observed.date}T08:00`),
  );
  const modelled = (index: number): number =>
    observed.cm + delta(index) - delta(reference);

  // Mesure en vigueur à chaque heure : la dernière connue.
  const byTime = new Map(measured.map((item) => [item.time, item.cm]));
  const carried: (number | undefined)[] = [];
  let current: number | undefined;
  let first = -1;
  let last = -1;
  hours.forEach((hour, index) => {
    const value = byTime.get(hour.time);
    if (value !== undefined) {
      current = value;
      if (first < 0) first = index;
      last = index;
    }
    carried.push(current);
  });
  const atReference = carried[Math.min(reference, last)];
  if (last - first < 24 || atReference === undefined) {
    return hours.map((_, index) => Math.max(0, Math.round(modelled(index))));
  }

  const scale =
    atReference >= 10
      ? Math.min(2, Math.max(0.5, observed.cm / atReference))
      : 1;
  const followed = (index: number): number =>
    observed.cm + ((carried[index] as number) - atReference) * scale;
  return hours.map((_, index) => {
    let value: number;
    if (index < first) value = followed(first) + delta(index) - delta(first);
    else if (index <= last) value = followed(index);
    else value = followed(last) + delta(index) - delta(last);
    return Math.max(0, Math.round(value));
  });
};
