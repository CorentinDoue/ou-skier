import type { DetailSeries, SkyKind } from '@ski-planner/shared';

/**
 * Ciel d'une heure d'une série : précipitations (dès 0,3 cm ou 0,3 mm dans
 * l'heure), puis position dans les nuages, puis part de soleil.
 */
export const hourSky = (series: DetailSeries, index: number): SkyKind => {
  if ((series.snowCm[index] ?? 0) >= 0.3) return 'snow';
  if ((series.rainMm[index] ?? 0) >= 0.3) return 'rain';
  const layer = series.cloudLayer[index];
  if (layer === 'in') return 'fog';
  if (layer === 'above') return 'above';
  const sun = series.sunPct[index] ?? 0;
  return sun >= 70 ? 'sun' : sun >= 25 ? 'partly' : 'cloud';
};
