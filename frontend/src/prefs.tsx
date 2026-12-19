import { PRACTICES, type Origin, type Practice } from '@ski-planner/shared';
import { createContext, useContext, useState, type ReactNode } from 'react';

const ORIGIN_KEY = 'ski-planner.origin';
const PRACTICE_KEY = 'ski-planner.practice';

/** Discipline affichée : une seule, ou toutes. */
export type PracticeFilter = Practice | 'all';

const readOrigin = (): Origin =>
  localStorage.getItem(ORIGIN_KEY) === 'praz' ? 'praz' : 'grenoble';

const readPractice = (): PracticeFilter => {
  const stored = localStorage.getItem(PRACTICE_KEY);
  return PRACTICES.includes(stored as Practice) ? (stored as Practice) : 'all';
};

const PrefsContext = createContext<{
  origin: Origin;
  setOrigin: (origin: Origin) => void;
  practice: PracticeFilter;
  setPractice: (practice: PracticeFilter) => void;
}>({
  origin: 'grenoble',
  setOrigin: () => undefined,
  practice: 'all',
  setPractice: () => undefined,
});

export const PrefsProvider = ({ children }: { children: ReactNode }) => {
  const [origin, setOriginState] = useState<Origin>(readOrigin);
  const [practice, setPracticeState] = useState<PracticeFilter>(readPractice);
  const setOrigin = (next: Origin): void => {
    localStorage.setItem(ORIGIN_KEY, next);
    setOriginState(next);
  };
  const setPractice = (next: PracticeFilter): void => {
    localStorage.setItem(PRACTICE_KEY, next);
    setPracticeState(next);
  };
  return (
    <PrefsContext.Provider value={{ origin, setOrigin, practice, setPractice }}>
      {children}
    </PrefsContext.Provider>
  );
};

export const usePrefs = () => useContext(PrefsContext);

/** Disciplines à afficher d'après le choix en cours. */
export const shownPractices = (filter: PracticeFilter): Practice[] =>
  filter === 'all' ? PRACTICES : [filter];
