import { WORTH_IT_SCORE } from '@ou-skier/shared';

/** Diamètre d'une pastille de la carte, et de la zone à toucher d'un point. */
export const PIN_SIZE = 26;

/**
 * Écart minimal entre les centres de deux pastilles chiffrées : les deux notes
 * restent lisibles, et elles se recouvrent de moins d'un tiers.
 */
export const MIN_PIN_GAP = 18;

export interface PinPoint {
  id: string;
  score: number;
  /** Position à l'écran, en pixels, au niveau de zoom en cours */
  x: number;
  y: number;
}

/**
 * Stations dont la pastille porte sa note, à un niveau de zoom donné ; les
 * autres sont de simples points. Sous le seuil, une note ne vaut pas la place
 * qu'elle prend. Entre deux stations trop proches, la mieux notée garde la
 * sienne ; l'autre la retrouve en zoomant.
 */
export const numberedPins = (points: PinPoint[]): Set<string> => {
  const kept: PinPoint[] = [];
  const byScore = points
    .filter((point) => point.score >= WORTH_IT_SCORE)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  for (const point of byScore) {
    const clear = kept.every(
      (other) =>
        Math.hypot(other.x - point.x, other.y - point.y) >= MIN_PIN_GAP,
    );
    if (clear) kept.push(point);
  }
  return new Set(kept.map((point) => point.id));
};
