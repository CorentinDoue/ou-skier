import { describe, expect, it } from 'vitest';
import type { Plan, PlanChoice } from './plans';
import {
  addShared,
  findShared,
  parseShared,
  replaceWithShared,
  shareUrl,
  upcomingShared,
} from './sharedPlans';

const TODAY = '2026-12-20';
/** 13 h à Paris : le matin est passé. */
const NOON = new Date('2026-12-20T12:00:00Z');

const choice = (change: Partial<PlanChoice> = {}): PlanChoice => ({
  date: '2026-12-21',
  slots: [0, 1],
  stationId: 'chamrousse',
  practice: 'piste',
  ...change,
});
const saved = (id: string, change: Partial<PlanChoice> = {}): Plan => ({
  ...choice(change),
  id,
  savedAt: '2026-12-19T08:00:00Z',
});
const create = (item: PlanChoice): Plan => ({
  ...item,
  id: 'nouvelle',
  savedAt: NOON.toISOString(),
});
const known = (id: string): boolean =>
  ['chamrousse', 'les-7-laux'].includes(id);
const read = (hash: string) => parseShared(hash, known);

describe('lien de partage', () => {
  const plans = [
    choice(),
    choice({ date: '2026-12-22', slots: [2], stationId: 'les-7-laux' }),
    choice({ date: '2026-12-23', slots: [0, 1, 2], practice: 'nordic' }),
  ];

  it('rend les sorties qu’il contient, et rien d’autre', () => {
    const url = new URL(shareUrl([saved('a')], 'https://ou-skier.fr'));
    expect(url.href).toBe(
      'https://ou-skier.fr/planning#partage=2026-12-21.01.chamrousse.piste',
    );
    expect(read(new URL(shareUrl(plans, 'https://ou-skier.fr')).hash)).toEqual({
      plans,
      damaged: false,
    });
  });

  it('ignore la ponctuation collée au lien', () => {
    expect(read('partage=2026-12-21.01.chamrousse.piste).')).toEqual({
      plans: [choice()],
      damaged: false,
    });
  });

  it('se retrouve dans un message collé en entier', () => {
    const url = shareUrl(plans, 'https://ou-skier.fr');
    const found = findShared(`On part là ?\n${url}\nDis-moi !`);
    expect(read(found ?? '')).toEqual({ plans, damaged: false });
    expect(findShared('https://ou-skier.fr/planning')).toBeUndefined();
  });

  it('garde ce qui se lit d’un lien coupé ou modifié', () => {
    for (const end of [
      '2026-12-2',
      '2026-12-22.01.chamrousse.pis',
      '2026-12-22.01.ailleurs.piste',
      '2026-12-22.7.chamrousse.piste',
      '2026-12-22..chamrousse.piste',
    ]) {
      expect(read(`partage=2026-12-21.01.chamrousse.piste_${end}`)).toEqual({
        plans: [choice()],
        damaged: true,
      });
    }
    expect(read('partage=')).toEqual({ plans: [], damaged: true });
  });

  it('ne compte qu’une fois une sortie répétée', () => {
    const one = '2026-12-21.10.chamrousse.piste';
    expect(read(`partage=${one}_${one}`)?.plans).toEqual([choice()]);
  });

  it('laisse les autres adresses au planning', () => {
    expect(read('')).toBeUndefined();
    expect(read('ailleurs')).toBeUndefined();
  });

  it('ne propose que les sorties encore possibles, par date', () => {
    const today = choice({ date: TODAY });
    expect(
      upcomingShared(
        [
          choice(),
          today,
          choice({ date: TODAY, slots: [0] }),
          choice({ date: '2026-12-19' }),
          choice({ date: '2026-12-28' }),
          choice({ date: '2026-12-99' }),
        ],
        TODAY,
        NOON,
      ),
    ).toEqual([today, choice()]);
  });
});

describe('reprise d’un planning partagé', () => {
  const past = saved('passée', { date: '2026-12-18' });
  const same = saved('même');
  const other = saved('autre', { stationId: 'les-7-laux' });
  const shared = [choice(), choice({ date: '2026-12-22' })];

  it('ajoute sans doublon, et garde les siennes', () => {
    expect(addShared([past, same, other], shared, create)).toEqual([
      past,
      same,
      other,
      create(shared[1]!),
    ]);
  });

  it('remplace celles à venir, sauf les mêmes et les passées', () => {
    expect(
      replaceWithShared([past, same, other], shared, create, NOON),
    ).toEqual([past, same, create(shared[1]!)]);
  });
});
