import type { BandDay, SkyKind } from '../types';
import { RAIN } from './daily';

/** Neige tombée pendant la fenêtre (cm) à partir de laquelle on affiche « neige ». */
const SNOWING_CM = 2;

/** Ciel dominant d'une journée ou d'un créneau, pour le pictogramme. */
export const skyOf = (band: BandDay, hours = 9): SkyKind => {
  if (band.rainDayMm >= RAIN.rainMmPerHour * hours) return 'rain';
  if (band.precipDayMm >= 1 && band.snowDayCm >= SNOWING_CM) return 'snow';
  if (band.cloudLayer === 'in') return 'fog';
  if (band.cloudLayer === 'above') return 'above';
  if (band.sunFrac >= 0.7) return 'sun';
  if (band.sunFrac >= 0.25) return 'partly';
  return 'cloud';
};

/**
 * Ciel d'après le code météo OMM d'une journée et sa part d'ensoleillement
 * (couche météo de la carte).
 */
export const skyFromCode = (code: number, sunFrac: number): SkyKind => {
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 51) return 'rain';
  if (code === 45 || code === 48) return 'fog';
  if (sunFrac >= 0.7) return 'sun';
  if (sunFrac >= 0.25) return 'partly';
  return 'cloud';
};
