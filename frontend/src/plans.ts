import {
  PRACTICES,
  SLOTS,
  SURFACE_LABEL,
  WORTH_IT_SCORE,
  WORTH_THE_DRIVE,
  addDays,
  daysBetween,
  parisParts,
  pickBest,
  rankStations,
  skyOf,
  type BandDay,
  type BandId,
  type DayForecast,
  type Departure,
  type Forecast,
  type Practice,
  type PracticeScore,
  type RankedStation,
  type SkyKind,
  type Surface,
} from '@ou-skier/shared';
import { formatTemp } from './format';
import { SLOT_SPOKEN, forecastAt, slotsOf } from './moment';
import { WEATHER_WORD, bandFor } from './why';

/**
 * Sorties prévues, gardées dans le navigateur sous cette clé : un tableau JSON
 * de `Plan`. À lire par `parsePlans`, jamais directement ; dans un composant,
 * par `usePlans` (plansStore.ts).
 */
export const PLANS_KEY = 'ou-skier.plans';

/** On planifie aujourd'hui et les sept jours qui suivent. */
export const PLAN_AHEAD_DAYS = 7;

/** Une sortie passée reste consultable deux semaines, puis s'efface. */
export const KEEP_PAST_DAYS = 14;

/** Conditions d'une discipline dans une station, telles que le site les montre. */
export interface Outlook {
  score: number;
  snowScore: number;
  weatherScore: number;
  surface: Surface;
  sky: SkyKind;
  tempC: number;
  gustKmh: number;
  powderCm: number;
  depthCm: number | null;
  avalancheRisk?: number;
  warnings: string[];
}

/** Ce que le site annonçait quand la sortie a été enregistrée. */
export interface PlanBaseline {
  /** Date de calcul des prévisions montrées ce jour-là (ISO) */
  at: string;
  /** Journée entière */
  day: Outlook;
  /** Créneaux choisis ; absent si le jour n'était pas encore détaillé */
  slots?: Outlook;
}

/** Une sortie prévue. */
export interface Plan {
  /** Stable : ne change pas quand la sortie est modifiée */
  id: string;
  /** Jour de la sortie, `YYYY-MM-DD`, heure de Paris */
  date: string;
  /**
   * Créneaux, un ou plusieurs, dans l'ordre : 0 matin, 1 midi, 2 après-midi.
   * Leurs heures sont dans `SLOTS`.
   */
  slots: number[];
  /** Identifiant dans `STATIONS_BY_ID` */
  stationId: string;
  practice: Practice;
  /** Enregistrement, ou dernière modification (ISO) */
  savedAt: string;
  baseline?: PlanBaseline;
}

/** Ce que l'on choisit ; le reste d'une sortie s'en déduit. */
export type PlanChoice = Pick<
  Plan,
  'date' | 'slots' | 'stationId' | 'practice'
>;

/**
 * De quoi remplir la feuille « Planifier » : ce que montrait la page d'où l'on
 * vient. Le reste suit la recommandation du site.
 */
export type PlanStart = Pick<Plan, 'date'> &
  Partial<Pick<Plan, 'slots' | 'stationId' | 'practice'>> & {
    /** Sortie à modifier ; sinon, une nouvelle */
    plan?: Plan;
  };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isOutlook = (value: unknown): value is Outlook =>
  isObject(value) &&
  ['score', 'snowScore', 'weatherScore', 'tempC', 'gustKmh', 'powderCm'].every(
    (key) => typeof value[key] === 'number',
  ) &&
  (value.depthCm === null || typeof value.depthCm === 'number') &&
  Object.hasOwn(SURFACE_LABEL, String(value.surface)) &&
  Object.hasOwn(WEATHER_WORD, String(value.sky)) &&
  Array.isArray(value.warnings) &&
  value.warnings.every((text) => typeof text === 'string');

const isBaseline = (value: unknown): value is PlanBaseline =>
  isObject(value) &&
  typeof value.at === 'string' &&
  isOutlook(value.day) &&
  (value.slots === undefined || isOutlook(value.slots));

/** Créneaux connus, sans doublon, dans l'ordre de la journée. */
const cleanSlots = (value: unknown): number[] =>
  Array.isArray(value) ? [0, 1, 2].filter((slot) => value.includes(slot)) : [];

/**
 * Sorties lues dans le navigateur. Une valeur illisible, ou une station qui
 * n'existe plus, est ignorée ; un repère illisible l'est seul, la sortie reste.
 */
export const parsePlans = (
  stored: string | null,
  exists: (stationId: string) => boolean,
): Plan[] => {
  let value: unknown;
  try {
    value = JSON.parse(stored ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown): Plan[] => {
    if (!isObject(item)) return [];
    const { id, date, stationId, practice, savedAt, baseline } = item;
    const slots = cleanSlots(item.slots);
    if (
      typeof id !== 'string' ||
      typeof date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      typeof stationId !== 'string' ||
      !exists(stationId) ||
      !PRACTICES.includes(practice as Practice) ||
      typeof savedAt !== 'string' ||
      slots.length === 0
    ) {
      return [];
    }
    return [
      {
        id,
        date,
        slots,
        stationId,
        practice: practice as Practice,
        savedAt,
        ...(isBaseline(baseline) ? { baseline } : {}),
      },
    ];
  });
};

/** Sans les sorties trop anciennes, dans l'ordre où elles auront lieu. */
export const tidyPlans = (plans: Plan[], today: string): Plan[] =>
  plans
    .filter((plan) => daysBetween(plan.date, today) <= KEEP_PAST_DAYS)
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || (a.slots[0] ?? 0) - (b.slots[0] ?? 0),
    );

/** Jours que l'on peut planifier. */
export const planDates = (today: string): string[] =>
  Array.from({ length: PLAN_AHEAD_DAYS + 1 }, (_, index) =>
    addDays(today, index),
  );

/** Créneaux d'un jour qui ne sont pas terminés, à l'heure de Paris. */
export const openSlots = (date: string, now: Date): number[] => {
  const { date: today, hour } = parisParts(now);
  if (date !== today) return date > today ? [0, 1, 2] : [];
  return [0, 1, 2].filter((slot) => hour < (SLOTS[slot]?.[1] ?? 0));
};

/**
 * Créneaux proposés d'emblée pour planifier un moment vu sur le site : le sien,
 * ou la journée. `undefined` s'il est terminé, ou trop loin pour le planning.
 */
export const plannableSlots = (
  { date, slot }: { date: string; slot?: number | undefined },
  now: Date,
): number[] | undefined => {
  if (!planDates(parisParts(now).date).includes(date)) return undefined;
  const slots = openSlots(date, now).filter(
    (item) => slot === undefined || item === slot,
  );
  return slots.length > 0 ? slots : undefined;
};

/** Vrai quand cette sortie, ou une plus longue qui la contient, est prévue. */
export const isPlanned = (plans: Plan[], choice: PlanChoice): boolean =>
  plans.some(
    (plan) =>
      plan.date === choice.date &&
      plan.stationId === choice.stationId &&
      plan.practice === choice.practice &&
      choice.slots.every((slot) => plan.slots.includes(slot)),
  );

/** Autres sorties prévues sur au moins un des mêmes créneaux. */
export const conflictsWith = (
  plans: Plan[],
  choice: Pick<Plan, 'date' | 'slots'> & { id?: string | undefined },
): Plan[] =>
  plans.filter(
    (plan) =>
      plan.id !== choice.id &&
      plan.date === choice.date &&
      plan.slots.some((slot) => choice.slots.includes(slot)),
  );

/**
 * Laisse la place à une sortie : les autres perdent les créneaux qu'elle prend,
 * et s'effacent s'il ne leur en reste aucun. Une sortie raccourcie garde son
 * repère de la journée ; celui de ses anciens créneaux ne vaut plus.
 */
export const makeRoom = (plans: Plan[], choice: Plan): Plan[] => {
  const taken = conflictsWith(plans, choice);
  return plans.flatMap((plan) => {
    if (!taken.includes(plan)) return [plan];
    const slots = plan.slots.filter((slot) => !choice.slots.includes(slot));
    if (slots.length === 0) return [];
    const { baseline, ...rest } = plan;
    return [
      {
        ...rest,
        slots,
        ...(baseline
          ? { baseline: { at: baseline.at, day: baseline.day } }
          : {}),
      },
    ];
  });
};

/** Vrai quand tous les créneaux de la sortie sont terminés. */
export const isPlanOver = (
  plan: Pick<Plan, 'date' | 'slots'>,
  now: Date,
): boolean => {
  const open = openSlots(plan.date, now);
  return !plan.slots.some((slot) => open.includes(slot));
};

/** « matin et midi », « toute la journée ». */
export const slotsLabel = (slots: number[]): string =>
  slots.length === 3
    ? 'toute la journée'
    : slots.map((slot) => SLOT_SPOKEN[slot]).join(' et ');

const mean = (values: number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;
const sum = (values: number[]): number =>
  values.reduce((total, value) => total + value, 0);

/**
 * Nature d'un avertissement, sans ses chiffres : « Rafales 62 km/h » et
 * « Rafales 70 km/h » disent la même chose.
 */
const warningKind = (warning: string): string => warning.replace(/\d+/g, '#');

/** Un avertissement par nature : le premier de la liste. */
const distinctWarnings = (warnings: string[]): string[] =>
  [
    ...new Map(
      [...warnings].reverse().map((text) => [warningKind(text), text]),
    ).values(),
  ].reverse();

/**
 * Note de plusieurs créneaux : leur moyenne. La neige et les raisons sont
 * celles du moins bon, le plus prudent.
 */
const mergeScores = (scores: PracticeScore[]): PracticeScore => {
  const byScore = [...scores].sort((a, b) => a.score - b.score);
  const worst = byScore[0] as PracticeScore;
  return {
    ...worst,
    score: Math.round(mean(scores.map((item) => item.score))),
    snowScore: Math.round(mean(scores.map((item) => item.snowScore))),
    weatherScore: Math.round(mean(scores.map((item) => item.weatherScore))),
    warnings: distinctWarnings(byScore.flatMap((item) => item.warnings)),
  };
};

/** Conditions de plusieurs créneaux : cumuls, moyennes, et le vent le plus fort. */
const mergeBands = (bands: BandDay[]): BandDay => {
  const first = bands[0] as BandDay;
  const last = bands[bands.length - 1] as BandDay;
  const risks = bands.flatMap((band) => band.avalancheRisk ?? []);
  const disagreements = bands.flatMap((band) => band.disagreements ?? []);
  const {
    cloudLayer: _layer,
    avalancheRisk: _risk,
    disagreements: _disagreements,
    ...rest
  } = first;
  return {
    ...rest,
    depthCm: last.depthCm,
    powderCm: mean(bands.map((band) => band.powderCm)),
    snowDayCm: sum(bands.map((band) => band.snowDayCm)),
    rainDayMm: sum(bands.map((band) => band.rainDayMm)),
    precipDayMm: sum(bands.map((band) => band.precipDayMm)),
    tMeanDayC: mean(bands.map((band) => band.tMeanDayC)),
    gustMaxKmh: Math.max(...bands.map((band) => band.gustMaxKmh)),
    sunFrac: mean(bands.map((band) => band.sunFrac)),
    modelsDisagree: bands.some((band) => band.modelsDisagree),
    // Chaque désaccord garde les heures de son créneau.
    ...(disagreements.length > 0 ? { disagreements } : {}),
    ...(risks.length > 0 ? { avalancheRisk: Math.max(...risks) } : {}),
    ...(first.cloudLayer !== undefined &&
    bands.every((band) => band.cloudLayer === first.cloudLayer)
      ? { cloudLayer: first.cloudLayer }
      : {}),
  };
};

const mergeDays = (days: DayForecast[]): DayForecast => {
  const first = days[0] as DayForecast;
  return {
    ...first,
    practices: Object.fromEntries(
      PRACTICES.flatMap((practice) => {
        const scores = days.flatMap((day) => day.practices[practice] ?? []);
        return scores.length === days.length
          ? [[practice, mergeScores(scores)]]
          : [];
      }),
    ),
    bands: Object.fromEntries(
      (Object.keys(first.bands) as BandId[]).flatMap((id) => {
        const bands = days.flatMap((day) => day.bands[id] ?? []);
        return bands.length === days.length ? [[id, mergeBands(bands)]] : [];
      }),
    ),
  };
};

/**
 * Prévision ramenée à une combinaison de créneaux, à classer telle quelle. Un
 * seul créneau garde exactement la note des autres pages. `undefined` si le
 * jour n'est pas détaillé : seule sa journée entière est alors connue.
 */
export const forecastAtSlots = (
  forecast: Forecast,
  date: string,
  slots: number[],
): Forecast | undefined => {
  const known = slotsOf(forecast, date).map(({ slot }) => slot);
  if (slots.length === 0 || !slots.every((slot) => known.includes(slot))) {
    return undefined;
  }
  const parts = slots.map((slot) => forecastAt(forecast, date, slot));
  if (parts.length === 1) return parts[0];
  return {
    ...forecast,
    stations: forecast.stations.map((station, index) => {
      const days = parts.flatMap(
        (part) =>
          part.stations[index]?.days.find((day) => day.date === date) ?? [],
      );
      return {
        ...station,
        days: days.length === parts.length ? [mergeDays(days)] : [],
      };
    }),
  };
};

const dayOf = (
  forecast: Forecast | undefined,
  { stationId, date }: Pick<Plan, 'stationId' | 'date'>,
): DayForecast | undefined =>
  forecast?.stations
    .find((station) => station.stationId === stationId)
    ?.days.find((day) => day.date === date);

const outlookOf = (
  day: DayForecast | undefined,
  practice: Practice,
  hours: number,
): Outlook | undefined => {
  const result = day?.practices[practice];
  const band = day && bandFor(day, practice);
  if (!result || !band) return undefined;
  return {
    score: result.score,
    snowScore: result.snowScore,
    weatherScore: result.weatherScore,
    surface: result.surface,
    sky: skyOf(band, hours),
    tempC: Math.round(band.tMeanDayC),
    gustKmh: Math.round(band.gustMaxKmh),
    powderCm: Math.round(band.powderCm),
    depthCm: band.depthCm,
    ...(band.avalancheRisk === undefined
      ? {}
      : { avalancheRisk: band.avalancheRisk }),
    warnings: result.warnings,
  };
};

/** Durée des créneaux choisis (h), pour juger du ciel dominant. */
export const slotHours = (slots: number[]): number =>
  sum(
    slots.map((slot) => {
      const [from, to] = SLOTS[slot] ?? [0, 0];
      return to - from;
    }),
  );

const WHOLE_DAY_HOURS = slotHours([0, 1, 2]);

/** Ce que le site annonce maintenant pour un choix : le repère d'une sortie. */
export const baselineOf = (
  forecast: Forecast,
  choice: PlanChoice,
): PlanBaseline | undefined => {
  const { date, slots, practice } = choice;
  const day = outlookOf(dayOf(forecast, choice), practice, WHOLE_DAY_HOURS);
  if (!day) return undefined;
  const detail = outlookOf(
    dayOf(forecastAtSlots(forecast, date, slots), choice),
    practice,
    slotHours(slots),
  );
  return {
    at: forecast.generatedAt,
    day,
    ...(detail ? { slots: detail } : {}),
  };
};

/** Écart de note en dessous duquel rien n'a vraiment changé. */
const SAME_SCORE = WORTH_THE_DRIVE.minGain;

/** Une condition qui a nettement changé. */
export interface Change {
  label: string;
  before: string;
  after: string;
}

export interface Evolution {
  trend: 'better' | 'same' | 'worse';
  before: number;
  after: number;
  /** Ce qui explique l'écart de note */
  cause?: 'snow' | 'weather' | 'other';
  changes: Change[];
  newWarnings: string[];
  goneWarnings: string[];
}

const cm = (value: number): string => `${Math.round(value)}\u00a0cm`;

/** Écarts à partir desquels une mesure mérite d'être citée. */
const NOTABLE = { tempC: 3, gustKmh: 15, powderCm: 5, depthCm: 10 };

/** Ce qui a changé entre deux annonces du site pour une même sortie. */
export const compareOutlooks = (before: Outlook, after: Outlook): Evolution => {
  const delta = after.score - before.score;
  const trend =
    delta >= SAME_SCORE ? 'better' : delta <= -SAME_SCORE ? 'worse' : 'same';
  const changes: Change[] = [];
  const add = (label: string, from: string, to: string): void => {
    if (from !== to) changes.push({ label, before: from, after: to });
  };
  add('Ciel', WEATHER_WORD[before.sky], WEATHER_WORD[after.sky]);
  add(
    'Neige',
    SURFACE_LABEL[before.surface].toLowerCase(),
    SURFACE_LABEL[after.surface].toLowerCase(),
  );
  if (Math.abs(after.powderCm - before.powderCm) >= NOTABLE.powderCm) {
    add('Neige fraîche', cm(before.powderCm), cm(after.powderCm));
  }
  if (
    before.depthCm !== null &&
    after.depthCm !== null &&
    Math.abs(after.depthCm - before.depthCm) >= NOTABLE.depthCm
  ) {
    add('Neige au sol', cm(before.depthCm), cm(after.depthCm));
  }
  if (Math.abs(after.tempC - before.tempC) >= NOTABLE.tempC) {
    add('Température', formatTemp(before.tempC), formatTemp(after.tempC));
  }
  if (Math.abs(after.gustKmh - before.gustKmh) >= NOTABLE.gustKmh) {
    add('Rafales', `${before.gustKmh}\u00a0km/h`, `${after.gustKmh}\u00a0km/h`);
  }
  if (after.avalancheRisk !== undefined) {
    add(
      'Risque d’avalanche',
      before.avalancheRisk === undefined
        ? 'pas encore connu'
        : `${before.avalancheRisk}/5`,
      `${after.avalancheRisk}/5`,
    );
  }
  const missing = (from: string[], known: string[]): string[] => {
    const kinds = new Set(known.map(warningKind));
    return from.filter((text) => !kinds.has(warningKind(text)));
  };
  // Une note tient aussi à ce que ni la neige ni la météo ne disent : épaisseur
  // du manteau, ouverture du domaine, risque d'avalanche.
  const sign = Math.sign(delta);
  const snow = sign * (after.snowScore - before.snowScore);
  const weather = sign * (after.weatherScore - before.weatherScore);
  const cause =
    Math.max(snow, weather) < SAME_SCORE
      ? 'other'
      : weather >= snow
        ? 'weather'
        : 'snow';
  return {
    trend,
    before: before.score,
    after: after.score,
    ...(trend === 'same' ? {} : { cause }),
    changes,
    newWarnings: missing(after.warnings, before.warnings),
    goneWarnings: missing(before.warnings, after.warnings),
  };
};

/** Une option nettement meilleure que la sortie prévue. */
export interface Alternative {
  /** Ce qui change : le lieu, la discipline ou le créneau */
  kind: 'place' | 'practice' | 'slot';
  entry: RankedStation;
  slots: number[];
}

/**
 * Meilleures options que la sortie prévue, le même jour. La règle est celle des
 * recommandations du site, appliquée depuis la station prévue : la note gagnée
 * doit payer la route en plus. Seuls comptent les créneaux qui restent à venir.
 */
export const alternativesTo = (
  plan: PlanChoice,
  forecast: Forecast,
  origin: Departure,
  now: Date,
): Alternative[] => {
  const { date, practice, stationId } = plan;
  const open = openSlots(date, now);
  const left = plan.slots.filter((slot) => open.includes(slot));
  if (left.length === 0) return [];
  const shown = forecastAtSlots(forecast, date, left) ?? forecast;
  const current = dayOf(shown, plan)?.practices[practice]?.score;
  if (current === undefined) return [];
  const drive = origin.min[stationId];
  const best = (candidates: RankedStation[]): RankedStation | undefined =>
    pickBest(
      candidates.filter(({ result, driveMin }) => {
        const further = drive === undefined ? 0 : Math.max(0, driveMin - drive);
        return (
          result.score >= WORTH_IT_SCORE &&
          result.score - current >=
            WORTH_THE_DRIVE.minGain + WORTH_THE_DRIVE.gainPerMin * further
        );
      }),
    );
  const place = best(rankStations(shown, date, practice, origin));
  const other = best(
    PRACTICES.filter((id) => id !== practice).flatMap((id) =>
      rankStations(shown, date, id, origin),
    ),
  );
  const later = open
    .filter((slot) => !plan.slots.includes(slot))
    .flatMap((slot) => {
      const at = forecastAtSlots(forecast, date, [slot]);
      const entry =
        at &&
        best(
          rankStations(at, date, practice, origin).filter(
            ({ station }) => station.id === stationId,
          ),
        );
      return entry ? [{ kind: 'slot' as const, entry, slots: [slot] }] : [];
    })
    .sort((a, b) => b.entry.result.score - a.entry.result.score)[0];
  return [
    ...(place ? [{ kind: 'place' as const, entry: place, slots: left }] : []),
    ...(later ? [later] : []),
    ...(other
      ? [{ kind: 'practice' as const, entry: other, slots: left }]
      : []),
  ];
};

/** Conditions annoncées maintenant pour une sortie. */
export interface PlanConditions {
  /**
   * Celles des créneaux choisis, ou de la journée entière tant que le jour
   * n'est pas détaillé.
   */
  day: DayForecast | undefined;
  detailed: boolean;
}

export const planConditions = (
  plan: PlanChoice,
  forecast: Forecast,
): PlanConditions => {
  const detail = dayOf(forecastAtSlots(forecast, plan.date, plan.slots), plan);
  return {
    day: detail ?? dayOf(forecast, plan),
    detailed: detail?.practices[plan.practice] !== undefined,
  };
};

/** Tout ce que le planning dit d'une sortie à venir. */
export interface PlanReview extends PlanConditions {
  /** Absente sans repère, ou tant que les prévisions sont les mêmes */
  evolution?: Evolution;
  /**
   * Vrai quand l'évolution compare des journées entières alors que le détail
   * des créneaux est arrivé depuis.
   */
  comparesWholeDay: boolean;
  alternatives: Alternative[];
}

export const reviewPlan = (
  plan: Plan,
  forecast: Forecast,
  origin: Departure,
  now: Date,
): PlanReview => {
  const { baseline } = plan;
  const latest = baselineOf(forecast, plan);
  // Comparer ce qui est comparable : des créneaux à des créneaux, sinon la
  // journée à la journée.
  const pair =
    !baseline || !latest || baseline.at === latest.at
      ? undefined
      : baseline.slots && latest.slots
        ? ([baseline.slots, latest.slots] as const)
        : ([baseline.day, latest.day] as const);
  return {
    ...planConditions(plan, forecast),
    ...(pair ? { evolution: compareOutlooks(...pair) } : {}),
    comparesWholeDay: Boolean(latest?.slots && !baseline?.slots),
    alternatives: alternativesTo(plan, forecast, origin, now),
  };
};
