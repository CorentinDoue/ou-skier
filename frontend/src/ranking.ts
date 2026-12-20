import { WORTH_IT_SCORE, type RankedStation } from '@ou-skier/shared';
import type { When } from './moment';

/** Tris du classement ; « compromis » par défaut, absent de l'adresse. */
export type RankingSort = 'compromis' | 'note' | 'trajet';

/** Tri lu dans l'adresse ; une valeur inconnue est ignorée. */
export const parseRankingSort = (
  value: unknown,
): Exclude<RankingSort, 'compromis'> | undefined =>
  value === 'note' || value === 'trajet' ? value : undefined;

/** Station classée, avec son rang dans la liste montrée. */
export interface Row {
  rank: number;
  entry: RankedStation;
}

/**
 * Classement prêt à montrer : trié, puis séparé des stations que leur note ne
 * permet pas de conseiller. Les rangs se suivent dans l'ordre affiché, d'un
 * groupe à l'autre. Au tri par compromis, la première est la recommandation de
 * l'accueil : elle reste en tête, même peu conseillée.
 */
export const arrangeRanking = (
  /** Dans l'ordre du compromis (voir `rankStations`) */
  ranked: RankedStation[],
  sort: RankingSort,
): { shown: Row[]; notAdvised: Row[] } => {
  const byScore = (a: RankedStation, b: RankedStation): number =>
    b.result.score - a.result.score;
  const byDrive = (a: RankedStation, b: RankedStation): number =>
    a.driveMin - b.driveMin;
  const sorted =
    sort === 'compromis'
      ? ranked
      : [...ranked].sort((a, b) =>
          sort === 'note'
            ? byScore(a, b) || byDrive(a, b)
            : byDrive(a, b) || byScore(a, b),
        );
  const isShown = (entry: RankedStation, index: number): boolean =>
    entry.result.score >= WORTH_IT_SCORE ||
    (sort === 'compromis' && index === 0);
  const shown = sorted.filter(isShown);
  const notAdvised = sorted.filter((entry, index) => !isShown(entry, index));
  return {
    shown: shown.map((entry, index) => ({ entry, rank: index + 1 })),
    notAdvised: notAdvised.map((entry, index) => ({
      entry,
      rank: shown.length + index + 1,
    })),
  };
};

/** Jours voisins parmi ceux proposés ; aucun au-delà du premier ou du dernier. */
export const neighbourDays = (
  days: When[][],
  date: string,
): { previous: When[] | undefined; next: When[] | undefined } => ({
  previous: days.filter((moments) => moments[0]!.date < date).at(-1),
  next: days.find((moments) => moments[0]!.date > date),
});
