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
