import { PRACTICES, type Practice } from '@ou-skier/shared';
import {
  isPlanOver,
  isPlanned,
  planDates,
  type Plan,
  type PlanChoice,
} from './plans';

/*
 * Planning partagé : le lien contient les sorties elles-mêmes, après le `#`,
 * que le navigateur n'envoie jamais au serveur.
 *
 *   /planning#partage=2026-12-28.01.chamrousse.piste_2026-12-30.012.autrans…
 *
 * Une sortie : date, créneaux, station, discipline. Seulement des signes que les
 * messageries laissent dans un lien. Des liens circulent : ce format doit rester
 * lisible.
 */
const KEY = 'partage=';
const BETWEEN_PLANS = '_';
const BETWEEN_FIELDS = '.';

/** Lien à partager, sur le site `origin` (« https://ou-skier.fr »). */
export const shareUrl = (plans: PlanChoice[], origin: string): string =>
  `${origin}/planning#${KEY}${plans
    .map(({ date, slots, stationId, practice }) =>
      [date, slots.join(''), stationId, practice].join(BETWEEN_FIELDS),
    )
    .join(BETWEEN_PLANS)}`;

export interface SharedPlans {
  plans: PlanChoice[];
  /** Vrai si une partie du lien n'a pas pu être lue : coupé, ou modifié */
  damaged: boolean;
}

/** Les deux sorties sont exactement les mêmes. */
export const sameChoice = (a: PlanChoice, b: PlanChoice): boolean =>
  a.date === b.date &&
  a.stationId === b.stationId &&
  a.practice === b.practice &&
  a.slots.join() === b.slots.join();

/**
 * Ce qui suit le `#` d'un lien de partage, retrouvé dans un texte collé : le
 * lien seul, ou tout le message qui le contenait.
 */
export const findShared = (text: string): string | undefined =>
  /#(partage=[\w.-]+)/.exec(text)?.[1];

const parsePlan = (
  text: string,
  exists: (stationId: string) => boolean,
): PlanChoice | undefined => {
  const [date = '', digits = '', stationId = '', practice, ...rest] =
    text.split(BETWEEN_FIELDS);
  const slots = [0, 1, 2].filter((slot) => digits.includes(String(slot)));
  return /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    /^[012]+$/.test(digits) &&
    exists(stationId) &&
    PRACTICES.includes(practice as Practice) &&
    rest.length === 0
    ? { date, slots, stationId, practice: practice as Practice }
    : undefined;
};

/**
 * Sorties d'un lien de partage, d'après ce qui suit le `#` ; `undefined` si
 * l'adresse n'en est pas un.
 */
export const parseShared = (
  hash: string,
  exists: (stationId: string) => boolean,
): SharedPlans | undefined => {
  const text = hash.replace(/^#/, '');
  if (!text.startsWith(KEY)) return undefined;
  const parts = text
    .slice(KEY.length)
    // Ponctuation d'une phrase, collée au lien par une messagerie.
    .replace(/[^a-z0-9]+$/i, '')
    .split(BETWEEN_PLANS);
  const read = parts.flatMap((part) => parsePlan(part, exists) ?? []);
  return {
    plans: read.filter(
      (plan, index) =>
        read.findIndex((other) => sameChoice(other, plan)) === index,
    ),
    damaged: read.length < parts.length,
  };
};

/** Sorties partagées que l'on peut encore mettre à son planning, par date. */
export const upcomingShared = (
  shared: PlanChoice[],
  today: string,
  now: Date,
): PlanChoice[] =>
  shared
    .filter(
      (plan) => planDates(today).includes(plan.date) && !isPlanOver(plan, now),
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || (a.slots[0] ?? 0) - (b.slots[0] ?? 0),
    );

/** Ajoute les sorties partagées aux siennes, sauf celles déjà prévues. */
export const addShared = (
  plans: Plan[],
  shared: PlanChoice[],
  create: (choice: PlanChoice) => Plan,
): Plan[] => [
  ...plans,
  ...shared.filter((choice) => !isPlanned(plans, choice)).map(create),
];

/**
 * Met les sorties partagées à la place des siennes. Restent les sorties passées,
 * et celles qui sont les mêmes des deux côtés, avec leur repère de départ.
 */
export const replaceWithShared = (
  plans: Plan[],
  shared: PlanChoice[],
  create: (choice: PlanChoice) => Plan,
  now: Date,
): Plan[] => [
  ...plans.filter((plan) => isPlanOver(plan, now)),
  ...shared.map(
    (choice) =>
      plans.find((plan) => sameChoice(plan, choice)) ?? create(choice),
  ),
];
