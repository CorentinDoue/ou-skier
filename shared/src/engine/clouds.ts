import type { CloudLayer } from '../types';

/** Nébulosité (%) à une altitude donnée, sur un niveau du modèle. */
export interface CloudLevel {
  heightM: number;
  coverPct: number;
}

/** Seuils de nébulosité : couche franche, et ciel considéré comme dégagé. */
export const CLOUD_LAYER = { thickPct: 60, thinPct: 30 };

const coverAt = (levels: CloudLevel[], altM: number): number => {
  const sorted = [...levels].sort((a, b) => a.heightM - b.heightM);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (!first || !last) return 0;
  if (altM <= first.heightM) return first.coverPct;
  if (altM >= last.heightM) return last.coverPct;
  for (let i = 1; i < sorted.length; i += 1) {
    const below = sorted[i - 1] as CloudLevel;
    const above = sorted[i] as CloudLevel;
    if (altM <= above.heightM) {
      const position = (altM - below.heightM) / (above.heightM - below.heightM);
      return below.coverPct + position * (above.coverPct - below.coverPct);
    }
  }
  return last.coverPct;
};

/**
 * Situe une altitude par rapport aux nuages à partir du profil vertical de
 * nébulosité du modèle. Les niveaux sont espacés d'environ 500 m : près de la
 * limite d'une couche, le résultat reste incertain.
 */
export const cloudLayerAt = (
  levels: CloudLevel[],
  altM: number,
): CloudLayer | undefined => {
  if (levels.length < 2) return undefined;
  const { thickPct, thinPct } = CLOUD_LAYER;
  const here = coverAt(levels, altM);
  if (here >= thickPct) return 'in';
  const max = (list: CloudLevel[]): number =>
    Math.max(0, ...list.map((level) => level.coverPct));
  const above = max(levels.filter((level) => level.heightM > altM));
  const below = max(levels.filter((level) => level.heightM < altM));
  if (here < thinPct && above < thinPct && below >= thickPct) return 'above';
  if (above >= thickPct) return 'below';
  if (here < thinPct && above < thinPct) return 'clear';
  return undefined;
};
