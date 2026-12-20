/**
 * Recherche de stations : sans accents ni casse, tirets et apostrophes comme
 * des espaces ; chaque mot tapé doit se retrouver dans le nom ou le massif
 * (« alpe huez », « 7 laux », « beaufortain » trouvent leur station).
 */
const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[-'’.]/g, ' ');

export const matchesQuery = (
  station: { name: string; massif: string },
  query: string,
): boolean => {
  const haystack = normalize(`${station.name} ${station.massif}`);
  return normalize(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
};
