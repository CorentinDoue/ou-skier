import { useEffect, useState, useSyncExternalStore } from 'react';
import { currentTime } from './replay';

/** Pas de l'horloge affichée : une minute suffit aux créneaux et aux « il y a ». */
const TICK_MS = 60_000;

/**
 * Heure courante, tenue à jour. Aussi au retour sur l'application : sur
 * téléphone, elle reste ouverte en arrière-plan du soir au matin.
 */
export const useNow = (): Date => {
  const [now, setNow] = useState(() => currentTime());
  useEffect(() => {
    const update = (): void => setNow(currentTime());
    const timer = setInterval(update, TICK_MS);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return now;
};

const subscribeOnline = (notify: () => void): (() => void) => {
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  return () => {
    window.removeEventListener('online', notify);
    window.removeEventListener('offline', notify);
  };
};

/** Faux quand l'appareil se sait hors connexion. */
export const useOnline = (): boolean =>
  useSyncExternalStore(subscribeOnline, () => navigator.onLine);

const WIDE = window.matchMedia('(min-width: 1024px)');
const subscribeWide = (notify: () => void): (() => void) => {
  WIDE.addEventListener('change', notify);
  return () => WIDE.removeEventListener('change', notify);
};

/** Vrai en grand écran (`lg`). */
export const useWideScreen = (): boolean =>
  useSyncExternalStore(subscribeWide, () => WIDE.matches);
