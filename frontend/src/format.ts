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

/** Durée de soleil, à dix minutes près : « 3 h 40 », « aucun ». */
export const formatSun = (hours: number): string => {
  const minutes = Math.round(hours * 6) * 10;
  return minutes === 0 ? 'aucun' : formatDrive(minutes);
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

const MONTH_FORMAT = {
  long: new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }),
  short: new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' }),
};

/** « Décembre 2026 », ou « déc. », pour un mois `YYYY-MM`. */
export const formatMonth = (
  month: string,
  style: 'long' | 'short' = 'long',
): string => {
  const text = MONTH_FORMAT[style].format(new Date(`${month}-01T00:00:00Z`));
  return style === 'long' ? capitalize(text) : text;
};

const DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** « 5 nov. », « 1er au 26 nov. » ou « 28 oct. au 2 nov. », d'un seul tenant. */
export const formatRange = (from: string, to: string): string => {
  const say = (date: string): string =>
    DATE_FORMAT.format(new Date(`${date}T00:00:00Z`))
      .replace(/^1 /, '1er ')
      .replaceAll(' ', '\u00a0');
  if (from === to) return say(to);
  const begin =
    from.slice(0, 7) === to.slice(0, 7)
      ? say(from).split('\u00a0')[0]
      : say(from);
  return `${begin} au ${say(to)}`;
};
