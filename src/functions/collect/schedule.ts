import { addDays, parisParts } from '@ski-planner/shared';

/**
 * Créneau de rafraîchissement auquel appartient un instant : le dernier
 * créneau (heure de Paris) déjà passé. Avant le premier créneau du jour,
 * c'est le dernier créneau de la veille.
 */
export const slotKey = (slotHours: number[], instant: Date): string => {
  const { date, hour } = parisParts(instant);
  const sorted = [...slotHours].sort((a, b) => a - b);
  const passed = sorted.filter((slot) => slot <= hour);
  const pad = (value: number): string => String(value).padStart(2, '0');
  const current = passed[passed.length - 1];
  if (current !== undefined) return `${date}T${pad(current)}`;
  return `${addDays(date, -1)}T${pad(sorted[sorted.length - 1] ?? 0)}`;
};

/**
 * Une source est à rafraîchir si elle n'a pas encore été récupérée avec
 * succès depuis le début du créneau en cours. Un échec est donc retenté à
 * l'exécution suivante, et une source quotidienne n'est lue qu'une fois par
 * jour même si le déclencheur tourne toutes les heures.
 */
export const isDue = (
  slotHours: number[],
  now: Date,
  lastSuccessAt: string | undefined,
): boolean => {
  if (!lastSuccessAt) return true;
  return slotKey(slotHours, new Date(lastSuccessAt)) < slotKey(slotHours, now);
};
