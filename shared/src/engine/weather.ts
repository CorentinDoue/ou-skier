import type { HourlyInput, HourWindow } from '../types';
import { curve, type Curve } from './curve';

export type WeatherKind = 'alpine' | 'nordic';

/**
 * Barème météo. La note d'une heure est un produit pondéré : un seul facteur
 * très mauvais (jour blanc, tempête) suffit à faire chuter la note.
 */
export const WEATHER = {
  /** Poids de la lumière, du vent et de la température. */
  weights: {
    alpine: { light: 0.55, wind: 0.3, temp: 0.15 },
    nordic: { light: 0.3, wind: 0.25, temp: 0.45 },
  },
  /**
   * En nordique on skie souvent en forêt : le relief reste lisible même par
   * temps bouché. La lumière est donc ramenée dans une plage plus étroite.
   */
  nordicLightFloor: 0.5,
  wind: {
    alpine: [
      [30, 1],
      [60, 0.6],
      [100, 0.05],
    ] as Curve,
    nordic: [
      [40, 1],
      [110, 0.2],
    ] as Curve,
  },
  temp: {
    alpine: [
      [-20, 0.3],
      [-12, 1],
      [4, 1],
      [10, 0.6],
    ] as Curve,
    nordic: [
      [-18, 0.3],
      [-10, 1],
      [1, 1],
      [6, 0.5],
    ] as Curve,
  },
  /** Lumière au-dessus de la mer de nuages, et dans la couche nuageuse. */
  aboveCloudLight: 0.85,
  inCloudLight: 0.12,
  /** Heures de ski prises en compte, et durée du meilleur créneau. */
  dayHours: [9, 16] as HourWindow,
  windowHours: 4,
  /** Part du meilleur créneau dans la note du jour (le reste : journée entière). */
  bestWindowWeight: 0.65,
};

/**
 * Lisibilité du relief sur une heure, de 0 (jour blanc) à 1 (grand soleil).
 * Un ciel couvert mais haut reste skiable ; des nuages bas ou des chutes de
 * neige donnent le jour blanc.
 */
export const lightIndex = (hour: HourlyInput): number => {
  const sun = Math.min(1, hour.sunshineS / 3600);
  let light = 0.25 + 0.75 * sun;
  light -= 0.17 * (hour.cloudLowPct / 100) * (1 - sun);
  // Au-dessus de la mer de nuages, on est au soleil même si le modèle, calé
  // sur le fond de vallée, annonce un ciel couvert.
  if (hour.cloudLayer === 'above')
    light = Math.max(light, WEATHER.aboveCloudLight);
  if (hour.precipMm > 0.1) light *= 1 - Math.min(0.5, hour.precipMm / 4);
  // Dans la couche : brouillard, relief illisible.
  if (hour.cloudLayer === 'in') light = Math.min(light, WEATHER.inCloudLight);
  return Math.max(0.05, light);
};

/** Note météo d'une heure, de 0 à 1. */
export const hourWeather = (kind: WeatherKind, hour: HourlyInput): number => {
  const weights = WEATHER.weights[kind];
  const rawLight = lightIndex(hour);
  const light =
    kind === 'nordic'
      ? WEATHER.nordicLightFloor + (1 - WEATHER.nordicLightFloor) * rawLight
      : rawLight;
  return (
    light ** weights.light *
    curve(hour.gustKmh, WEATHER.wind[kind]) ** weights.wind *
    curve(hour.tempC, WEATHER.temp[kind]) ** weights.temp
  );
};

const mean = (values: number[]): number =>
  values.reduce((total, value) => total + value, 0) / values.length;

/**
 * Note météo d'une journée (0 à 100) et son meilleur créneau. On skie
 * rarement toute la journée : une belle éclaircie de quelques heures compte
 * plus que la moyenne du jour.
 * `dayHours` contient les heures de `WEATHER.dayHours`, dans l'ordre.
 */
export const dayWeather = (
  kind: WeatherKind,
  dayHours: HourlyInput[],
  firstHour: number = WEATHER.dayHours[0],
): { score: number; bestWindow: HourWindow } => {
  const scores = dayHours.map((hour) => hourWeather(kind, hour));
  const size = Math.min(WEATHER.windowHours, scores.length);
  let best = -1;
  let bestStart = 0;
  for (let start = 0; start + size <= scores.length; start += 1) {
    const value = mean(scores.slice(start, start + size));
    if (value > best) {
      best = value;
      bestStart = start;
    }
  }
  const score =
    WEATHER.bestWindowWeight * best +
    (1 - WEATHER.bestWindowWeight) * mean(scores);
  return {
    score: Math.round(score * 100),
    bestWindow: [firstHour + bestStart, firstHour + bestStart + size],
  };
};
