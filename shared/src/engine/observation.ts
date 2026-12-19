import type { StationObservation } from '../types';

/**
 * Réunit deux bulletins d'une même station. Le premier prime champ par champ ;
 * le second comble ce qui manque. Les hauteurs de neige vont par quatre (haut,
 * bas et leurs altitudes) : elles viennent toutes de la même source.
 */
export const mergeObservations = (
  primary: StationObservation | undefined,
  fallback: StationObservation | undefined,
): StationObservation | undefined => {
  if (!primary) return fallback;
  if (!fallback) return primary;
  const hasDepth = (item: StationObservation): boolean =>
    item.depthTopCm !== undefined || item.depthBottomCm !== undefined;
  const depths = hasDepth(primary) ? primary : fallback;
  const merged: StationObservation = {
    ...fallback,
    ...primary,
    source: [...new Set([primary.source, fallback.source])].join(', '),
  };
  for (const key of [
    'depthTopCm',
    'depthBottomCm',
    'altTopM',
    'altBottomM',
  ] as const) {
    if (depths[key] === undefined) delete merged[key];
    else merged[key] = depths[key];
  }
  return merged;
};
