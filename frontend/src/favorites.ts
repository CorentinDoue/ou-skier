/**
 * Stations favorites lues dans le navigateur. Une valeur illisible, ou une
 * station qui n'existe plus, est ignorée : rien ne doit empêcher la page de
 * s'afficher.
 */
export const parseFavorites = (
  stored: string | null,
  exists: (id: string) => boolean,
): string[] => {
  try {
    const value: unknown = JSON.parse(stored ?? '[]');
    if (!Array.isArray(value)) return [];
    const ids = value.filter(
      (id): id is string => typeof id === 'string' && exists(id),
    );
    return [...new Set(ids)];
  } catch {
    return [];
  }
};

/** Ajoute la station, la dernière en fin de liste, ou la retire. */
export const toggled = (favorites: string[], id: string): string[] =>
  favorites.includes(id)
    ? favorites.filter((item) => item !== id)
    : [...favorites, id];
