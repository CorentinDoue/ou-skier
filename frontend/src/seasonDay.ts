import { SEASON_EVENTS, type SeasonBand } from '@ou-skier/shared';

/**
 * Ce qui a marqué une journée à une altitude : ce qui est tombé d'abord, sinon
 * la température. Une seule réponse par jour, pour la frise de la saison.
 */
export type SeasonDayKind =
  'snow' | 'rain' | 'thaw' | 'mild' | 'frost' | 'unknown';

export const SEASON_DAY_LABEL: Record<SeasonDayKind, string> = {
  snow: 'Neige',
  rain: 'Pluie',
  thaw: 'Doux, sans gel',
  mild: 'Gel puis dégel',
  frost: 'Gel toute la journée',
  unknown: 'Non mesuré',
};

export const seasonDay = (
  band: Pick<SeasonBand, 'snowCm' | 'rainMm' | 'tMinC' | 'tMaxC'>,
  index: number,
): SeasonDayKind => {
  const snowCm = band.snowCm[index] ?? 0;
  const rainMm = band.rainMm[index] ?? 0;
  const snowed = snowCm >= SEASON_EVENTS.snowDayCm;
  // Un centimètre de neige pèse environ un millimètre : le plus lourd l'emporte.
  if (rainMm >= SEASON_EVENTS.rainDayMm && (!snowed || rainMm > snowCm))
    return 'rain';
  if (snowed) return 'snow';
  const min = band.tMinC[index] ?? null;
  const max = band.tMaxC[index] ?? null;
  if (min === null || max === null) return 'unknown';
  if (min > 0) return 'thaw';
  return max > 0 ? 'mild' : 'frost';
};
