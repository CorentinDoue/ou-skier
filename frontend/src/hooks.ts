import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { ArchivedVersion } from '@ou-skier/shared';
import { replayedVersion, versionTimeline } from './replay';

// Le dernier argument de `useSyncExternalStore` vaut au build, où les pages sont
// écrites en HTML sans navigateur (`seo/`).

/** Pas de l'horloge affichée : une minute suffit aux créneaux et aux « il y a ». */
const TICK_MS = 60_000;

/** Version passée que l'on revoit, absente en temps normal. */
export const useReplayed = (): ArchivedVersion | undefined =>
  useSyncExternalStore(
    replayedVersion.subscribe,
    replayedVersion.get,
    () => undefined,
  );

/** Frise des versions ouverte (grand écran). */
export const useVersionTimeline = (): boolean =>
  useSyncExternalStore(
    versionTimeline.subscribe,
    versionTimeline.get,
    () => false,
  );

/**
 * Heure courante, tenue à jour. Aussi au retour sur l'application : sur
 * téléphone, elle reste ouverte en arrière-plan du soir au matin. Arrêtée à
 * l'heure de sa publication quand on revoit une version passée.
 */
export const useNow = (): Date => {
  const replayed = useReplayed();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = (): void => setNow(new Date());
    const timer = setInterval(update, TICK_MS);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return useMemo(
    () => (replayed ? new Date(replayed.generatedAt) : now),
    [replayed, now],
  );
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
  useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );

const WIDE =
  typeof window === 'undefined'
    ? undefined
    : window.matchMedia('(min-width: 1024px)');
const subscribeWide = (notify: () => void): (() => void) => {
  WIDE?.addEventListener('change', notify);
  return () => WIDE?.removeEventListener('change', notify);
};

/** Vrai en grand écran (`lg`). */
export const useWideScreen = (): boolean =>
  useSyncExternalStore(
    subscribeWide,
    () => WIDE?.matches ?? false,
    () => false,
  );
