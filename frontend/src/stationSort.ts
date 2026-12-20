/** Tris de la liste ; « distance » par défaut, absent de l'adresse. */
export type StationSort = 'distance' | 'note' | 'nom';

/** Tri lu dans l'adresse ; une valeur inconnue est ignorée. */
export const parseStationSort = (
  value: unknown,
): Exclude<StationSort, 'distance'> | undefined =>
  value === 'note' || value === 'nom' ? value : undefined;

/** Ce qu'il faut d'une ligne pour la trier. */
export interface Sortable {
  name: string;
  /** Meilleure note montrée ; absente sans prévision */
  score: number | undefined;
  /** Temps de route ; absent sans itinéraire connu */
  driveMin: number | undefined;
}

/**
 * Lignes triées, celles sans note ou sans itinéraire à la fin. À égalité, la
 * plus proche, puis l'ordre alphabétique.
 */
export const sortStations = <T extends Sortable>(
  rows: T[],
  sort: StationSort,
): T[] => {
  // « École » se range avec les E, « 7 Laux » avant les lettres.
  const byName = (a: T, b: T): number => a.name.localeCompare(b.name, 'fr');
  const byDrive = (a: T, b: T): number => {
    const [x, y] = [a.driveMin ?? Infinity, b.driveMin ?? Infinity];
    return x === y ? 0 : x - y;
  };
  return [...rows].sort((a, b) => {
    if (sort === 'nom') return byName(a, b);
    const scores = sort === 'note' ? (b.score ?? -1) - (a.score ?? -1) : 0;
    return scores || byDrive(a, b) || byName(a, b);
  });
};
