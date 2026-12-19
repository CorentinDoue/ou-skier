const PARIS_PARTS = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});

/** Date et heure locales à Paris pour un instant donné. */
export const parisParts = (instant: Date): { date: string; hour: number } => {
  const parts = Object.fromEntries(
    PARIS_PARTS.formatToParts(instant).map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
  };
};

export const parisDate = (instant: Date): string => parisParts(instant).date;

const toUtc = (date: string): number => Date.parse(`${date}T00:00:00Z`);

/** Ajoute des jours à une date `YYYY-MM-DD`. */
export const addDays = (date: string, days: number): string =>
  new Date(toUtc(date) + days * 86_400_000).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string): number =>
  Math.round((toUtc(to) - toUtc(from)) / 86_400_000);

/** Jour de la semaine d'une date `YYYY-MM-DD` : 0 = dimanche … 6 = samedi. */
export const weekday = (date: string): number =>
  new Date(toUtc(date)).getUTCDay();
