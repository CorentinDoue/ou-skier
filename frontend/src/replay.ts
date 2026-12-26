import { parisParts, type ArchivedVersion } from '@ou-skier/shared';

/*
 * Revoir le site tel qu'il était : les données viennent d'une version archivée
 * et l'horloge s'arrête à l'heure de sa publication. Le choix vaut pour
 * l'onglet en cours.
 */

const ID = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}$/;

/** Version choisie, lue dans le navigateur ; une valeur invalide est ignorée. */
export const parseReplay = (
  stored: string | null,
): ArchivedVersion | undefined => {
  try {
    const value = JSON.parse(stored ?? 'null') as ArchivedVersion | null;
    return value &&
      ID.test(value.id) &&
      !Number.isNaN(Date.parse(value.generatedAt))
      ? { id: value.id, generatedAt: value.generatedAt }
      : undefined;
  } catch {
    return undefined;
  }
};

const readStored = (key: string): string | null => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    // Stockage refusé par le navigateur, ou absent (tests).
    return null;
  }
};

/** Valeur gardée pour l'onglet en cours, et suivie par les pages (hooks.ts). */
const createStore = <T>(key: string, parse: (stored: string | null) => T) => {
  let value = parse(readStored(key));
  const listeners = new Set<() => void>();
  return {
    get: (): T => value,
    set: (next: T): void => {
      value = next;
      try {
        if (next) sessionStorage.setItem(key, JSON.stringify(next));
        else sessionStorage.removeItem(key);
      } catch {
        // Stockage refusé : le choix ne survit pas à un rechargement.
      }
      for (const notify of listeners) notify();
    },
    subscribe: (notify: () => void): (() => void) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
  };
};

/** Version revue, absente en temps normal. Dans un composant : `useReplayed`. */
export const replayedVersion = createStore('version-revue', parseReplay);

/** Frise des versions ouverte, en bas des pages sur grand écran. */
export const versionTimeline = createStore(
  'frise-versions',
  (stored) => stored === 'true',
);

/** L'heure à laquelle la page se place : maintenant, ou celle de la version revue. */
export const currentTime = (): Date => {
  const version = replayedVersion.get();
  return version ? new Date(version.generatedAt) : new Date();
};

/** Adresse d'un fichier de données, au présent ou dans une version passée. */
export const dataPath = (file: string, version?: ArchivedVersion): string =>
  version ? `/data/archive/${version.id}/${file}` : `/data/${file}`;

const LABEL = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'Europe/Paris',
});
const TIME = new Intl.DateTimeFormat('fr-FR', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});

/** « 17 h 10 », à l'heure de Paris. */
export const versionTime = ({ generatedAt }: ArchivedVersion): string =>
  TIME.format(new Date(generatedAt)).replace(':', '\u00a0h\u00a0');

/** « ven. 25 déc. à 17 h 10 » */
export const versionLabel = (version: ArchivedVersion): string =>
  `${LABEL.format(new Date(version.generatedAt))} à ${versionTime(version)}`;

/**
 * Heures habituelles de publication, à Paris (docs/mises-a-jour.md). Sur
 * téléphone, chacune a sa colonne, la même d'un jour à l'autre.
 */
const PUBLICATION_HOURS = [5, 6, 8, 9, 11, 17, 21];

/** Colonne d'une version : la dernière heure habituelle déjà passée. */
export const versionColumn = ({ generatedAt }: ArchivedVersion): number => {
  const { hour } = parisParts(new Date(generatedAt));
  return Math.max(
    0,
    PUBLICATION_HOURS.filter((usual) => usual <= hour).length - 1,
  );
};

export interface VersionDay {
  date: string;
  /** Dans l'ordre du temps ; les minutes ne sont dites que pour départager */
  versions: { version: ArchivedVersion; label: string }[];
}

/** Versions regroupées par jour (heure de Paris), dans l'ordre du temps. */
export const versionDays = (versions: ArchivedVersion[]): VersionDay[] => {
  const days = new Map<string, ArchivedVersion[]>();
  for (const version of [...versions].sort((a, b) =>
    a.generatedAt.localeCompare(b.generatedAt),
  )) {
    const { date } = parisParts(new Date(version.generatedAt));
    days.set(date, [...(days.get(date) ?? []), version]);
  }
  const hourOf = (version: ArchivedVersion): number =>
    parisParts(new Date(version.generatedAt)).hour;
  return [...days].map(([date, items]) => ({
    date,
    versions: items.map((version) => ({
      version,
      label:
        items.filter((item) => hourOf(item) === hourOf(version)).length > 1
          ? versionTime(version)
          : `${hourOf(version)}\u00a0h`,
    })),
  }));
};
