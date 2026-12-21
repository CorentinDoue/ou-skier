import type { DayForecast, Practice } from '@ou-skier/shared';

/**
 * Avertissement d'avalanche de niveau 4 ou 5, à montrer plus fort que les
 * autres. Le moteur publie des phrases, pas des codes : reconnu à son texte
 * (un test le compare à ce que le moteur écrit vraiment).
 */
export const isSevere = (warning: string): boolean =>
  /avalanche.*\([45]\/5\)/.test(warning);

/**
 * Avertissements dans l'ordre du moteur, regroupés par gravité : des lignes
 * voisines de même gravité partagent un bandeau.
 */
export const groupBySeverity = (
  warnings: string[],
): { severe: boolean; items: string[] }[] => {
  const groups: { severe: boolean; items: string[] }[] = [];
  for (const warning of warnings) {
    const severe = isSevere(warning);
    const last = groups[groups.length - 1];
    if (last?.severe === severe) last.items.push(warning);
    else groups.push({ severe, items: [warning] });
  }
  return groups;
};

/** Un avertissement, et les disciplines qu'il concerne. */
export interface PracticeWarning {
  text: string;
  practices: Practice[];
}

/** Avertissements d'une journée, sans doublon, par ordre de discipline. */
export const warningsOf = (
  day: Pick<DayForecast, 'practices'>,
  practices: Practice[],
): PracticeWarning[] => {
  const found: PracticeWarning[] = [];
  for (const practice of practices) {
    for (const text of day.practices[practice]?.warnings ?? []) {
      const known = found.find((item) => item.text === text);
      if (known) known.practices.push(practice);
      else found.push({ text, practices: [practice] });
    }
  }
  return found;
};

/**
 * Avertissements présents sur toutes les lignes d'une liste : dits une fois
 * au-dessus plutôt que répétés. Une ligne seule garde les siens.
 */
export const sharedWarnings = (lists: string[][]): string[] => {
  const [first, ...rest] = lists;
  if (!first || rest.length === 0) return [];
  return first.filter((text) => rest.every((list) => list.includes(text)));
};
