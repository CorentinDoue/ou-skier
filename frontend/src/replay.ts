import type { ArchivedVersion } from '@ou-skier/shared';

/**
 * Revoir le site tel qu'il était : les données viennent d'une version archivée
 * et l'horloge s'arrête à l'heure de sa publication. Le choix vaut pour
 * l'onglet en cours et la page est rechargée à chaque changement : rien de la
 * version d'avant ne reste en mémoire.
 */
const STORAGE_KEY = 'version-revue';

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

const readStored = (): string | null => {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    // Stockage refusé par le navigateur, ou absent (tests).
    return null;
  }
};

/** Version revue, absente en temps normal. */
export const REPLAYED = parseReplay(readStored());

/** L'heure à laquelle la page se place : maintenant, ou celle de la version revue. */
export const currentTime = (): Date =>
  REPLAYED ? new Date(REPLAYED.generatedAt) : new Date();

/** Adresse d'un fichier de données, dans la version affichée. */
export const dataPath = (
  file: string,
  version: ArchivedVersion | undefined = REPLAYED,
): string =>
  version ? `/data/archive/${version.id}/${file}` : `/data/${file}`;

/** Ouvre l'accueil dans une version passée. */
export const startReplay = (version: ArchivedVersion): void => {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(version));
  window.location.assign('/');
};

/** Revient au présent, sur la même page mais au moment par défaut. */
export const stopReplay = (): void => {
  sessionStorage.removeItem(STORAGE_KEY);
  const { pathname } = window.location;
  // Le classement d'un jour passé n'existe plus au présent.
  window.location.assign(pathname.startsWith('/jour/') ? '/' : pathname);
};

const LABEL = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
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

/** « vendredi 25 décembre à 17 h 10 » */
export const versionLabel = (version: ArchivedVersion): string =>
  `${LABEL.format(new Date(version.generatedAt))} à ${versionTime(version)}`;
