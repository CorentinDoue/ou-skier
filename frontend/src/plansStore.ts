import { STATIONS_BY_ID, parisDate, type Forecast } from '@ou-skier/shared';
import { useSyncExternalStore } from 'react';
import { addShared, replaceWithShared } from './sharedPlans';
import {
  PLANS_KEY,
  makeRoom,
  baselineOf,
  parsePlans,
  tidyPlans,
  type Plan,
  type PlanChoice,
} from './plans';

/** Dernière lecture : la même valeur doit rendre le même tableau à React. */
let last: { stored: string | null; plans: Plan[] } | undefined;

/** Sorties enregistrées dans ce navigateur, par date. */
export const readPlans = (): Plan[] => {
  const stored = localStorage.getItem(PLANS_KEY);
  if (last?.stored !== stored || !last) {
    last = {
      stored,
      plans: tidyPlans(
        parsePlans(stored, (id) => Object.hasOwn(STATIONS_BY_ID, id)),
        parisDate(new Date()),
      ),
    };
  }
  return last.plans;
};

const listeners = new Set<() => void>();

// Relues avant d'écrire : ne pas effacer celles ajoutées ailleurs entre-temps.
const update = (change: (plans: Plan[]) => Plan[]): void => {
  const plans = tidyPlans(change(readPlans()), parisDate(new Date()));
  localStorage.setItem(PLANS_KEY, JSON.stringify(plans));
  listeners.forEach((notify) => notify());
};

/**
 * Enregistre une sortie : nouvelle, ou à la place de celle du même `id`. Avec
 * `replacing`, les autres sorties lui laissent ses créneaux.
 */
export const savePlan = (plan: Plan, replacing = false): void =>
  update((plans) => [
    ...(replacing ? makeRoom(plans, plan) : plans).filter(
      (item) => item.id !== plan.id,
    ),
    plan,
  ]);

export const removePlan = (id: string): void =>
  update((plans) => plans.filter((plan) => plan.id !== id));

/** Identifiant d'une nouvelle sortie. */
export const newPlanId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * Reprend les sorties d'un planning partagé : en plus des siennes, ou à la place
 * de celles à venir. Leur repère est ce que le site annonce maintenant.
 */
export const importPlans = (
  shared: PlanChoice[],
  forecast: Forecast,
  { replacing }: { replacing: boolean },
): void => {
  const now = new Date();
  const create = (choice: PlanChoice): Plan => {
    const baseline = baselineOf(forecast, choice);
    return {
      ...choice,
      id: newPlanId(),
      savedAt: now.toISOString(),
      ...(baseline ? { baseline } : {}),
    };
  };
  update((plans) =>
    replacing
      ? replaceWithShared(plans, shared, create, now)
      : addShared(plans, shared, create),
  );
};

const subscribe = (notify: () => void): (() => void) => {
  // Changées dans un autre onglet, ou dans l'application installée.
  const onStorage = ({ key }: StorageEvent): void => {
    if (key === PLANS_KEY || key === null) notify();
  };
  listeners.add(notify);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(notify);
    window.removeEventListener('storage', onStorage);
  };
};

/** Au build, où les pages sont écrites sans navigateur. */
const NO_PLANS: Plan[] = [];

/** Sorties enregistrées, tenues à jour. */
export const usePlans = (): Plan[] =>
  useSyncExternalStore(subscribe, readPlans, () => NO_PLANS);
