import type { Origin } from '@ski-planner/shared';
import { createContext, useContext, useState, type ReactNode } from 'react';

const STORAGE_KEY = 'ski-planner.origin';

const readOrigin = (): Origin =>
  localStorage.getItem(STORAGE_KEY) === 'praz' ? 'praz' : 'grenoble';

const PrefsContext = createContext<{
  origin: Origin;
  setOrigin: (origin: Origin) => void;
}>({ origin: 'grenoble', setOrigin: () => undefined });

export const PrefsProvider = ({ children }: { children: ReactNode }) => {
  const [origin, setOriginState] = useState<Origin>(readOrigin);
  const setOrigin = (next: Origin): void => {
    localStorage.setItem(STORAGE_KEY, next);
    setOriginState(next);
  };
  return (
    <PrefsContext.Provider value={{ origin, setOrigin }}>
      {children}
    </PrefsContext.Provider>
  );
};

export const usePrefs = () => useContext(PrefsContext);
