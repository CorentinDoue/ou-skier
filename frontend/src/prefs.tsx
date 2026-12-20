import {
  DEFAULT_DEPARTURES,
  PRACTICES,
  type Departure,
  type Practice,
} from '@ou-skier/shared';
import { createContext, useContext, useState, type ReactNode } from 'react';

const DEPARTURES_KEY = 'ou-skier.departures';
const PRACTICE_KEY = 'ou-skier.practice';

// Clés d'avant le renommage du projet (ski-planner → ou-skier) : reprises une
// fois, pour ne pas perdre les choix déjà faits par les visiteurs.
for (const key of [DEPARTURES_KEY, PRACTICE_KEY]) {
  const legacy = key.replace('ou-skier.', 'ski-planner.');
  const value = localStorage.getItem(legacy);
  if (value !== null && localStorage.getItem(key) === null) {
    localStorage.setItem(key, value);
  }
  localStorage.removeItem(legacy);
}
/** Nombre de départs récents gardés dans le navigateur. */
const MAX_RECENT = 6;

/** Discipline affichée : une seule, ou toutes. */
export type PracticeFilter = Practice | 'all';

const isDeparture = (value: unknown): value is Departure => {
  const item = value as Departure | undefined;
  return (
    typeof item?.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.min === 'object' &&
    item.min !== null
  );
};

/** Derniers départs utilisés, le premier étant celui en cours. */
const readDepartures = (): Departure[] => {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(DEPARTURES_KEY) ?? 'null',
    );
    if (Array.isArray(stored) && stored.length > 0) {
      const valid = stored.filter(isDeparture);
      if (valid.length > 0) return valid;
    }
  } catch {
    // Valeur illisible : on repart des départs par défaut.
  }
  return DEFAULT_DEPARTURES;
};

const readPractice = (): PracticeFilter => {
  const stored = localStorage.getItem(PRACTICE_KEY);
  return PRACTICES.includes(stored as Practice) ? (stored as Practice) : 'all';
};

const PrefsContext = createContext<{
  /** Point de départ en cours */
  origin: Departure;
  setOrigin: (origin: Departure) => void;
  /** Départs récents, celui en cours compris */
  recent: Departure[];
  practice: PracticeFilter;
  setPractice: (practice: PracticeFilter) => void;
}>({
  origin: DEFAULT_DEPARTURES[0] as Departure,
  setOrigin: () => undefined,
  recent: DEFAULT_DEPARTURES,
  practice: 'all',
  setPractice: () => undefined,
});

export const PrefsProvider = ({ children }: { children: ReactNode }) => {
  const [recent, setRecent] = useState<Departure[]>(readDepartures);
  const [practice, setPracticeState] = useState<PracticeFilter>(readPractice);
  const setOrigin = (next: Departure): void => {
    const list = [next, ...recent.filter((item) => item.id !== next.id)].slice(
      0,
      MAX_RECENT,
    );
    localStorage.setItem(DEPARTURES_KEY, JSON.stringify(list));
    setRecent(list);
  };
  const setPractice = (next: PracticeFilter): void => {
    localStorage.setItem(PRACTICE_KEY, next);
    setPracticeState(next);
  };
  return (
    <PrefsContext.Provider
      value={{
        origin: recent[0] ?? (DEFAULT_DEPARTURES[0] as Departure),
        setOrigin,
        recent,
        practice,
        setPractice,
      }}
    >
      {children}
    </PrefsContext.Provider>
  );
};

export const usePrefs = () => useContext(PrefsContext);

/** Disciplines à afficher d'après le choix en cours. */
export const shownPractices = (filter: PracticeFilter): Practice[] =>
  filter === 'all' ? PRACTICES : [filter];
