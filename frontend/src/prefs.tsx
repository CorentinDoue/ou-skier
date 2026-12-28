import {
  DEFAULT_DEPARTURES,
  PRACTICES,
  STATIONS_BY_ID,
  type Departure,
  type Practice,
} from '@ou-skier/shared';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { ORIGINS_VERSION, useOrigins } from './data';
import { refreshDepartures } from './departures';
import { parseFavorites, toggled } from './favorites';
import { storage } from './storage';

/** Lue aussi par le script des pages écrites au build (`seo/pages.tsx`). */
export const DEPARTURES_KEY = 'ou-skier.departures';
/** Version de la table d'où viennent les temps des départs enregistrés. */
const DEPARTURES_VERSION_KEY = 'ou-skier.departures-version';
const PRACTICE_KEY = 'ou-skier.practice';
const FAVORITES_KEY = 'ou-skier.favorites';

// Clés d'avant le renommage du projet (ski-planner → ou-skier) : reprises une
// fois, pour ne pas perdre les choix déjà faits par les visiteurs.
for (const key of [DEPARTURES_KEY, PRACTICE_KEY]) {
  const legacy = key.replace('ou-skier.', 'ski-planner.');
  const value = storage?.getItem(legacy);
  if (value != null && storage?.getItem(key) === null) {
    storage.setItem(key, value);
  }
  storage?.removeItem(legacy);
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
      storage?.getItem(DEPARTURES_KEY) ?? 'null',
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

/** Des départs sont enregistrés, avec les temps d'une table remplacée depuis. */
const hasStaleDepartures = (): boolean =>
  storage?.getItem(DEPARTURES_KEY) != null &&
  storage.getItem(DEPARTURES_VERSION_KEY) !== ORIGINS_VERSION;

const readPractice = (): PracticeFilter => {
  const stored = storage?.getItem(PRACTICE_KEY);
  return PRACTICES.includes(stored as Practice) ? (stored as Practice) : 'all';
};

const readFavorites = (): string[] =>
  parseFavorites(storage?.getItem(FAVORITES_KEY) ?? null, (id) =>
    Object.hasOwn(STATIONS_BY_ID, id),
  );

const PrefsContext = createContext<{
  /** Point de départ en cours */
  origin: Departure;
  setOrigin: (origin: Departure) => void;
  /** Départs récents, celui en cours compris */
  recent: Departure[];
  practice: PracticeFilter;
  setPractice: (practice: PracticeFilter) => void;
  /** Stations favorites, par identifiant */
  favorites: string[];
  toggleFavorite: (id: string) => void;
}>({
  origin: DEFAULT_DEPARTURES[0] as Departure,
  setOrigin: () => undefined,
  recent: DEFAULT_DEPARTURES,
  practice: 'all',
  setPractice: () => undefined,
  favorites: [],
  toggleFavorite: () => undefined,
});

export const PrefsProvider = ({ children }: { children: ReactNode }) => {
  const [recent, setRecent] = useState<Departure[]>(readDepartures);
  const [practice, setPracticeState] = useState<PracticeFilter>(readPractice);
  const [favorites, setFavorites] = useState(readFavorites);
  // Table recalculée depuis la dernière visite : les départs enregistrés
  // prennent ses temps. Hors connexion, ce sera pour la prochaine fois.
  const [stale, setStale] = useState(hasStaleDepartures);
  const { data: table } = useOrigins(stale);
  useEffect(() => {
    if (!stale || !table) return;
    const list = refreshDepartures(readDepartures(), table);
    localStorage.setItem(DEPARTURES_KEY, JSON.stringify(list));
    localStorage.setItem(DEPARTURES_VERSION_KEY, ORIGINS_VERSION);
    setRecent(list);
    setStale(false);
  }, [stale, table]);
  // Changés dans un autre onglet, ou dans l'application installée.
  useEffect(() => {
    const update = ({ key }: StorageEvent): void => {
      // Sans clé : tout le stockage a été vidé.
      if (key === FAVORITES_KEY || key === null) setFavorites(readFavorites());
    };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, []);
  const toggleFavorite = (id: string): void => {
    // Relus avant d'écrire : ne pas effacer ceux ajoutés ailleurs entre-temps.
    const next = toggled(readFavorites(), id);
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    setFavorites(next);
  };
  const setOrigin = (next: Departure): void => {
    const list = [next, ...recent.filter((item) => item.id !== next.id)].slice(
      0,
      MAX_RECENT,
    );
    localStorage.setItem(DEPARTURES_KEY, JSON.stringify(list));
    // Premier départ choisi : ses temps viennent de la table en cours. Sinon,
    // d'autres départs peuvent encore attendre les leurs.
    if (!stale) localStorage.setItem(DEPARTURES_VERSION_KEY, ORIGINS_VERSION);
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
        favorites,
        toggleFavorite,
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
