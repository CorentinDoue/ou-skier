import { currentTime } from './replay';

const DAY_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** Première lettre en capitale : le début d'une phrase ou d'un titre. */
export const capitalize = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);

/**
 * Texte qui se coupe bien en fin de ligne : aucune ne commence par « / », et un
 * nombre ne quitte pas son unité.
 */
export const lineSafe = (text: string): string =>
  text
    .replaceAll(' /', '\u00a0/')
    .replace(/(\d) (?=(?:°C|cm|mm|km|m|min|h)(?!\p{L}))/gu, '$1\u00a0');

/** « Samedi 26 décembre » pour une date `YYYY-MM-DD`. */
export const formatDay = (date: string): string =>
  capitalize(DAY_FORMAT.format(new Date(`${date}T00:00:00Z`)));

const SHORT_DAY_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** « sam. 26 » pour une date `YYYY-MM-DD`. */
export const formatShortDay = (date: string): string =>
  SHORT_DAY_FORMAT.format(new Date(`${date}T00:00:00Z`));

/** Temps de route : « 50 min », « 2 h 15 », d'un seul tenant en fin de ligne. */
export const formatDrive = (minutes: number): string => {
  if (minutes === 0) return 'Sur place';
  const rest = minutes % 60;
  return minutes < 60
    ? `${minutes}\u00a0min`
    : `${Math.floor(minutes / 60)}\u00a0h${rest === 0 ? '' : `\u00a0${String(rest).padStart(2, '0')}`}`;
};

/** « 2 h 15 de route, par Vaujany » ; « Sur place » sans route à faire. */
export const driveText = (minutes: number, via?: string): string =>
  `${formatDrive(minutes)}${minutes > 0 ? ' de route' : ''}${via ? `, par ${via}` : ''}`;

export const formatAgo = (
  iso: string,
  now = currentTime().getTime(),
): string => {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `il y a ${hours} h`;
  return `il y a ${Math.round(hours / 24)} jours`;
};

export const formatTemp = (tempC: number): string => {
  const rounded = Math.round(tempC);
  return `${rounded > 0 ? '+' : ''}${rounded}°`.replace('-', '−');
};
