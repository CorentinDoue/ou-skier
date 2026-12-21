import {
  WORTH_IT_SCORE,
  type DayPlan,
  type Practice,
  type RankedStation,
} from '@ou-skier/shared';
import { describe, expect, it } from 'vitest';
import { otherPractices, recommendedId, topElsewhere } from './options';

const entry = (id: string, practice: Practice, score: number) =>
  ({ station: { id }, practice, result: { score } }) as RankedStation;
const names = (entries: RankedStation[]) =>
  entries.map((item) => `${item.station.id} ${item.practice}`);

const best = entry('la-grave', 'powder', 91);
const nordic = entry('bessans', 'nordic', 100);
const piste = entry('val-cenis', 'piste', 95);
const plan: DayPlan = {
  date: '2026-12-21',
  best,
  byPractice: { nordic, piste, powder: best },
  topConditions: nordic,
};

describe('station désignée d’office sur la carte', () => {
  it('est la recommandation, seulement si elle vaut la sortie', () => {
    const scored = (score: number) =>
      recommendedId({ ...plan, best: entry('la-grave', 'powder', score) });
    expect(recommendedId(plan)).toBe('la-grave');
    expect(scored(WORTH_IT_SCORE)).toBe('la-grave');
    expect(scored(WORTH_IT_SCORE - 1)).toBeUndefined();
    expect(recommendedId({ ...plan, best: undefined })).toBeUndefined();
  });
});

describe('options sous la recommandation', () => {
  it('ne répète pas la station déjà montrée comme mieux notée', () => {
    expect(topElsewhere(plan)).toBe(nordic);
    expect(names(otherPractices(plan))).toEqual(['val-cenis piste']);
  });

  it('garde la même station dans une autre discipline', () => {
    const other = { ...plan, topConditions: entry('bessans', 'piste', 100) };
    expect(names(otherPractices(other))).toEqual([
      'bessans nordic',
      'val-cenis piste',
    ]);
  });

  it('n’annonce rien de mieux quand la recommandation a la meilleure note', () => {
    const top = { ...plan, topConditions: best };
    expect(topElsewhere(top)).toBeUndefined();
    expect(names(otherPractices(top))).toEqual([
      'bessans nordic',
      'val-cenis piste',
    ]);
    expect(otherPractices({ date: plan.date, byPractice: {} })).toEqual([]);
  });
});
