const DAY_FORMAT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

const capitalize = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);

/** « Samedi 26 décembre » pour une date `YYYY-MM-DD`. */
export const formatDay = (date: string): string =>
  capitalize(DAY_FORMAT.format(new Date(`${date}T00:00:00Z`)));

/** Temps de route, suivi de l'accès retenu quand ce n'est pas le principal. */
export const formatDrive = (minutes: number, via?: string): string => {
  if (minutes === 0) return 'Sur place';
  const rest = minutes % 60;
  const time =
    minutes < 60
      ? `${minutes} min`
      : `${Math.floor(minutes / 60)} h${rest === 0 ? '' : ` ${String(rest).padStart(2, '0')}`}`;
  return via ? `${time} par ${via}` : time;
};

export const formatAgo = (iso: string, now = Date.now()): string => {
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
