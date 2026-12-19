import type { BandDay, SkyKind } from '../types';
import { RAIN } from './daily';

/** Neige tombée pendant la fenêtre (cm) à partir de laquelle on affiche « neige ». */
const SNOWING_CM = 2;

/** Cumuls d'une fenêtre horaire, de quoi choisir son pictogramme. */
export interface WindowTotals {
  rainMm: number;
  snowCm: number;
  precipMm: number;
  sunFrac: number;
  /** Durée de la fenêtre (h) */
  hours: number;
}

/**
 * Ciel d'une fenêtre d'après ses cumuls : la pluie et la neige priment sur la
 * lumière. Même règle pour les stations et pour les mailles de la carte.
 */
export const skyFromTotals = (totals: WindowTotals): SkyKind => {
  if (totals.rainMm >= RAIN.rainMmPerHour * totals.hours) return 'rain';
  if (totals.precipMm >= 1 && totals.snowCm >= SNOWING_CM) return 'snow';
  if (totals.sunFrac >= 0.7) return 'sun';
  if (totals.sunFrac >= 0.25) return 'partly';
  return 'cloud';
};

/** Ciel dominant d'une journée ou d'un créneau, pour le pictogramme. */
export const skyOf = (band: BandDay, hours = 9): SkyKind => {
  const sky = skyFromTotals({
    rainMm: band.rainDayMm,
    snowCm: band.snowDayCm,
    precipMm: band.precipDayMm,
    sunFrac: band.sunFrac,
    hours,
  });
  if (sky === 'rain' || sky === 'snow') return sky;
  if (band.cloudLayer === 'in') return 'fog';
  if (band.cloudLayer === 'above') return 'above';
  return sky;
};

/**
 * Ciel d'après le code météo OMM d'une journée (0 h–24 h) et sa part
 * d'ensoleillement. Repli de la carte quand les heures de ski manquent : le
 * code retient l'événement le plus marqué, nuit comprise. Le brouillard
 * compte comme un ciel couvert.
 */
export const skyFromCode = (code: number, sunFrac: number): SkyKind => {
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 51) return 'rain';
  if (sunFrac >= 0.7) return 'sun';
  if (sunFrac >= 0.25) return 'partly';
  return 'cloud';
};
