import {
  PRACTICE_LABEL,
  WORTH_IT_SCORE,
  addDays,
  forecastAtSlot,
  parisParts,
  planDay,
  planningDates,
  slotWindow,
  weekday,
  type BandId,
  type DayForecast,
  type DayPlan,
  type Departure,
  type Forecast,
  type HourWindow,
  type Practice,
} from '@ou-skier/shared';
import { capitalize, formatDay } from './format';
import { scoreName } from './scoreColor';
import { isUncertain } from './warnings';

/** Libellés courts des créneaux, là où la place manque. */
export const SLOT_SHORT = ['Matin', 'Midi', 'Aprèm'] as const;
export const SLOT_SPOKEN = ['matin', 'midi', 'après-midi'] as const;

const utc = (date: string): Date => new Date(`${date}T00:00:00Z`);

const LONG_DAY = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});
const SHORT_WEEKDAY = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  timeZone: 'UTC',
});

/**
 * Un jour entier, ou un créneau d'un jour détaillé, avec sa recommandation :
 * une case de la frise.
 */
export interface Moment {
  date: string;
  slot?: number;
  window?: HourWindow;
  plan: DayPlan;
}

/** Un moment sans sa recommandation : un jour, ou un de ses créneaux. */
export type When = Pick<Moment, 'date' | 'slot' | 'window'>;

/** Moment dans l'adresse : jour (`d`) et créneau (`c`). */
export interface MomentSearch {
  d?: string;
  c?: number;
}

/** Le moment choisi, tel qu'il se lit dans le titre : « ce matin », « le … ». */
export const whenLabel = (
  date: string,
  slot: number | undefined,
  today: string,
): string => {
  if (date === today) {
    return slot === undefined
      ? 'aujourd’hui'
      : (['ce matin', 'ce midi', 'cet après-midi'][slot] ?? 'aujourd’hui');
  }
  if (date === addDays(today, 1)) {
    return slot === undefined
      ? 'demain'
      : (['demain matin', 'demain midi', 'demain après-midi'][slot] ??
          'demain');
  }
  const day = `le ${LONG_DAY.format(utc(date))}`;
  return slot === undefined
    ? day
    : `${day} ${['au matin', 'à midi', 'l’après-midi'][slot] ?? ''}`.trim();
};

/** Nom court d'un jour dans la frise : « Auj. 20 », « Demain 21 », « mar 22 ». */
export const dayLabel = (date: string, today: string): string => {
  const name =
    date === today
      ? 'Auj.'
      : date === addDays(today, 1)
        ? 'Demain'
        : SHORT_WEEKDAY.format(utc(date)).replace('.', '');
  return `${name} ${utc(date).getUTCDate()}`;
};

export const isWeekend = (date: string): boolean =>
  [0, 6].includes(weekday(date));

/**
 * « 14 h–17 h », sans coupure de ligne : espaces insécables, et un caractère
 * de largeur nulle (U+2060) qui interdit la coupure après le tiret.
 */
export const formatWindow = ([from, to]: HourWindow): string =>
  `${from}\u00a0h–\u2060${to}\u00a0h`;

/** Durée de la journée de ski (8 h–17 h), pour un moment sans créneau. */
const DAY_HOURS = 9;

/**
 * Durée d'un moment, en heures, pour juger du ciel dominant (`skyOf`) : le
 * même millimètre de pluie compte plus sur trois heures que sur la journée.
 */
export const hoursOf = (window: HourWindow | undefined): number =>
  window ? window[1] - window[0] : DAY_HOURS;

/** Créneau lu dans l'adresse (`?c=`) : 0, 1 ou 2, rien d'autre. */
export const parseSlot = (value: unknown): number | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  const slot = Number(value);
  return [0, 1, 2].includes(slot) ? slot : undefined;
};

/** Paramètres d'adresse d'un moment ; pas de créneau pour un jour entier. */
export const momentSearch = ({
  date,
  slot,
}: Pick<Moment, 'date' | 'slot'>): MomentSearch => ({
  d: date,
  ...(slot === undefined ? {} : { c: slot }),
});

/** Moment lu dans l'adresse, ce qui n'est pas valable étant ignoré. */
export const parseMoment = (search: Record<string, unknown>): MomentSearch => {
  const c = parseSlot(search.c);
  return {
    ...(typeof search.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(search.d)
      ? { d: search.d }
      : {}),
    ...(c === undefined ? {} : { c }),
  };
};

/** Créneaux d'un jour détaillé, avec leur fenêtre ; aucun pour les autres. */
export const slotsOf = (
  forecast: Forecast,
  date: string,
): { slot: number; window: HourWindow }[] =>
  [0, 1, 2].flatMap((slot) => {
    const window = slotWindow(forecast, date, slot);
    return window ? [{ slot, window }] : [];
  });

/**
 * Risque d'avalanche du jour reporté sur les tranches d'un créneau. Le bulletin
 * vaut pour la journée : le fichier ne le donne que là, alors que les notes des
 * créneaux en tiennent déjà compte.
 */
export const withDayRisk = (
  bands: DayForecast['bands'],
  day: Pick<DayForecast, 'bands'>,
): DayForecast['bands'] =>
  Object.fromEntries(
    Object.entries(bands).map(([id, band]) => {
      const risk = band.avalancheRisk ?? day.bands[id as BandId]?.avalancheRisk;
      return [id, risk === undefined ? band : { ...band, avalancheRisk: risk }];
    }),
  );

/** Prévisions par créneau déjà calculées, oubliées avec leur fichier. */
const atSlots = new WeakMap<Forecast, Map<string, Forecast>>();

/**
 * Prévision à classer pour un moment : celle du créneau, ou celle du jour
 * entier. L'accueil et le classement passent tous deux par ici : leurs notes
 * ne peuvent pas se contredire. Un même moment rend toujours le même objet :
 * la page se met à jour chaque minute, et la carte, qui redessine ses stations
 * quand la prévision change, fermerait sinon la bulle que l'on est en train de
 * lire.
 */
export const forecastAt = (
  forecast: Forecast,
  date: string,
  slot: number | undefined,
): Forecast => {
  if (slot === undefined) return forecast;
  const known = atSlots.get(forecast) ?? new Map<string, Forecast>();
  atSlots.set(forecast, known);
  const key = `${date}/${slot}`;
  const shown = known.get(key) ?? computeAtSlot(forecast, date, slot);
  known.set(key, shown);
  return shown;
};

const computeAtSlot = (
  forecast: Forecast,
  date: string,
  slot: number,
): Forecast => {
  const whole = new Map(
    forecast.stations.map((station) => [
      station.stationId,
      station.days.find((day) => day.date === date),
    ]),
  );
  const atSlot = forecastAtSlot(forecast, date, slot);
  return {
    ...atSlot,
    stations: atSlot.stations.map((station) => ({
      ...station,
      days: station.days.map((day) => {
        const source = whole.get(station.stationId);
        return day.date === date && source
          ? { ...day, bands: withDayRisk(day.bands, source) }
          : day;
      }),
    })),
  };
};

/**
 * Vrai quand un moment est terminé, à l'heure de Paris. Un jour sans détail
 * par créneau dure jusqu'à minuit.
 */
export const isPast = (
  { date, window }: Pick<Moment, 'date' | 'window'>,
  now: Date,
): boolean => {
  const { date: today, hour } = parisParts(now);
  if (date !== today) return date < today;
  return window !== undefined && hour >= window[1];
};

/**
 * Jours et créneaux proposés, les mêmes sur toutes les pages : les premiers
 * jours en créneaux, les suivants entiers. Part du vrai jour à Paris, pas de
 * celui du fichier, qui peut dater de la veille.
 */
export const timeline = (forecast: Forecast, now: Date): When[][] => {
  const { date: today } = parisParts(now);
  const known = new Set(
    forecast.stations.flatMap((station) => station.days.map((day) => day.date)),
  );
  return planningDates(forecast.today)
    .filter((date) => date === today || (date > today && known.has(date)))
    .map((date): When[] => {
      const slots = slotsOf(forecast, date);
      return slots.length > 0
        ? slots.map(({ slot, window }) => ({ date, slot, window }))
        : [{ date }];
    });
};

/**
 * Moments avec leur recommandation ; les derniers jours, qui n'en ont pas
 * toujours, ne sont pas montrés.
 */
export const buildMoments = (
  forecast: Forecast,
  origin: Departure,
  only: Practice | undefined,
  now: Date,
  /** Plan d'un moment : `planDay`, sauf affichage à l'envers (`variant.tsx`) */
  planOf: typeof planDay = planDay,
): Moment[][] => {
  const { date: today } = parisParts(now);
  return timeline(forecast, now)
    .map((moments) =>
      moments.map((when): Moment => ({
        ...when,
        plan: planOf(
          forecastAt(forecast, when.date, when.slot),
          when.date,
          origin,
          only,
        ),
      })),
    )
    .filter(
      (moments) =>
        moments[0]?.date === today ||
        moments.some((moment) => moment.plan.best),
    );
};

/**
 * Moment à montrer. Sans demande, le premier qui n'est pas terminé : après
 * 17 h, c'est demain matin. Un moment demandé par l'adresse est respecté,
 * même passé : le lien a pu être partagé.
 */
export const findMoment = <T extends When>(
  days: T[][],
  { d, c }: MomentSearch,
  now: Date,
): T | undefined => {
  const asked =
    d === undefined
      ? undefined
      : days.find((moments) => moments[0]?.date === d);
  if (asked) {
    return (
      (c === undefined
        ? undefined
        : asked.find((moment) => moment.slot === c)) ??
      asked.find((moment) => !isPast(moment, now)) ??
      asked[asked.length - 1]
    );
  }
  const all = days.flat();
  return all.find((moment) => !isPast(moment, now)) ?? all[0];
};

/**
 * Moment montré sur la fiche d'une station, et ses notes à ce moment-là. Les
 * liens du site donnent toujours le leur : un jour sans créneau y est la
 * journée entière, comme dans le classement, même si elle est détaillée. Sans
 * demande, ou pour un jour passé, c'est le moment par défaut de l'accueil.
 */
export const stationMoment = (
  forecast: Forecast,
  stationId: string,
  { d, c }: MomentSearch,
  now: Date,
): { when: When; day: DayForecast | undefined } | undefined => {
  const days = timeline(forecast, now);
  const asked = days.find((moments) => moments[0]?.date === d);
  const when = asked
    ? (asked.find((moment) => c !== undefined && moment.slot === c) ?? {
        date: asked[0]!.date,
      })
    : findMoment(days, {}, now);
  if (!when) return undefined;
  const dayAt = (slot: number | undefined): DayForecast | undefined =>
    forecastAt(forecast, when.date, slot)
      .stations.find((station) => station.stationId === stationId)
      ?.days.find((day) => day.date === when.date);
  const day = dayAt(when.slot);
  if (day || when.slot === undefined) return { when, day };
  // Cette station n'a pas le détail par créneau : sa journée entière.
  return { when: { date: when.date }, day: dayAt(undefined) };
};

/**
 * Meilleur créneau d'un jour détaillé, parmi ceux qui ne sont pas terminés.
 * `remaining` dit que d'autres le sont : ce n'est alors peut-être pas le
 * meilleur de la journée.
 */
export const bestSlot = (
  day: DayForecast | undefined,
  practice: Practice,
  now: Date,
):
  | {
      slot: number;
      window: HourWindow;
      score: number;
      /** Modèles météo en désaccord sur ce créneau */
      uncertain: boolean;
      remaining: boolean;
    }
  | undefined => {
  const slots = day?.slots ?? [];
  const remaining = slots.some(({ window }) =>
    isPast({ date: day!.date, window }, now),
  );
  return slots
    .flatMap(({ window, practices }, slot) => {
      const result = practices[practice];
      return !result || isPast({ date: day!.date, window }, now)
        ? []
        : [
            {
              slot,
              window,
              score: result.score,
              uncertain: isUncertain(result),
              remaining,
            },
          ];
    })
    .sort((a, b) => b.score - a.score || a.slot - b.slot)[0];
};

/**
 * Après un moment sans rien de convaincant, le prochain qui vaut la sortie :
 * pas encore terminé, avec une recommandation au-dessus du seuil.
 */
export const nextGoodMoment = (
  days: Moment[][],
  current: Pick<Moment, 'date' | 'slot'>,
  now: Date,
): Moment | undefined => {
  const all = days.flat();
  const at = all.findIndex(
    (moment) => moment.date === current.date && moment.slot === current.slot,
  );
  return all
    .slice(at + 1)
    .find(
      (moment) =>
        !isPast(moment, now) &&
        (moment.plan.best?.result.score ?? 0) >= WORTH_IT_SCORE,
    );
};

/**
 * Nom complet d'une case de la frise, pour les lecteurs d'écran. Sans
 * recommandation (liste des stations), la case ne dit que le moment.
 */
export const momentName = (
  moment: When & { plan?: DayPlan },
  now: Date,
): string =>
  [
    formatDay(moment.date),
    isWeekend(moment.date) && 'week-end',
    moment.slot !== undefined && SLOT_SPOKEN[moment.slot],
    moment.window && `de ${moment.window[0]} h à ${moment.window[1]} h`,
    isPast(moment, now) && 'passé',
    moment.plan &&
      (moment.plan.best
        ? scoreName(moment.plan.best.result.score).replace('Note', 'note')
        : 'pas de note'),
  ]
    .filter(Boolean)
    .join(', ');

/** Recommandation d'un moment en une phrase courte, annoncée quand elle change. */
export const momentSummary = (moment: Moment, today: string): string => {
  const when = whenLabel(moment.date, moment.slot, today);
  const { best } = moment.plan;
  const text = !best
    ? `${when} : pas de prévision.`
    : best.result.score < WORTH_IT_SCORE
      ? `${when} : rien de convaincant.`
      : `${when} : ${best.station.name}, ${PRACTICE_LABEL[best.practice].toLowerCase()}, ${scoreName(best.result.score).replace('Note', 'note')}.`;
  return capitalize(text);
};
