import type { StationObservation } from '@ou-skier/shared';
import { capitalize, formatDay } from './format';

export type OpeningStatus = NonNullable<StationObservation['status']>;

/** L'état publié est celui du domaine alpin ; fermé, il faut le dire. */
const WORD: Record<OpeningStatus, string> = {
  open: 'ouvert',
  partial: 'partiellement ouvert',
  closed: 'domaine alpin fermé',
};

/**
 * État du domaine selon le dernier relevé, daté quand il le faut : montré sous
 * un autre jour, « ouvert » se lirait comme une prévision.
 */
export const openingOf = (
  observation:
    Pick<StationObservation, 'status' | 'closed' | 'date'> | undefined,
  shown: string,
  today: string,
): { status: OpeningStatus; label: string } | undefined => {
  const status =
    observation?.status ?? (observation?.closed ? 'closed' : undefined);
  if (!observation || !status) return undefined;
  const word = WORD[status];
  if (observation.date !== today) {
    const day = formatDay(observation.date).toLowerCase();
    return { status, label: `Relevé du ${day} : ${word}` };
  }
  return {
    status,
    label: shown === today ? capitalize(word) : `Aujourd’hui : ${word}`,
  };
};
