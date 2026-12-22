import type { RankedStation } from '@ou-skier/shared';
import { describe, expect, it } from 'vitest';
import type { When } from './moment';
import { arrangeRanking, parseRankingSort } from './ranking';

const entry = (id: string, score: number, driveMin: number) =>
  ({ station: { id }, result: { score }, driveMin }) as RankedStation;
const list = (rows: { rank: number; entry: RankedStation }[]) =>
  rows.map((row) => `${row.rank} ${row.entry.station.id}`);

/** Ordre du compromis : la proche et médiocre devant la lointaine. */
const ranked = [
  entry('proche', 35, 20),
  entry('belle', 80, 120),
  entry('faible', 30, 30),
  entry('bonne', 80, 90),
];

describe('classement', () => {
  it('garde la recommandation en tête du compromis, même sous 40', () => {
    const { shown, notAdvised } = arrangeRanking(ranked, 'compromis');
    expect(list(shown)).toEqual(['1 proche', '2 belle', '3 bonne']);
    expect(list(notAdvised)).toEqual(['4 faible']);
  });

  it('trie par note, la plus proche d’abord à note égale', () => {
    const { shown, notAdvised } = arrangeRanking(ranked, 'note');
    expect(list(shown)).toEqual(['1 bonne', '2 belle']);
    expect(list(notAdvised)).toEqual(['3 proche', '4 faible']);
  });

  it('trie par trajet, sans faire passer devant une station peu conseillée', () => {
    const { shown, notAdvised } = arrangeRanking(ranked, 'trajet');
    expect(list(shown)).toEqual(['1 bonne', '2 belle']);
    expect(list(notAdvised)).toEqual(['3 proche', '4 faible']);
  });

  it('accepte une liste vide, et ne modifie pas celle reçue', () => {
    expect(arrangeRanking([], 'compromis')).toEqual({
      shown: [],
      notAdvised: [],
    });
    const before = [...ranked];
    arrangeRanking(ranked, 'note');
    expect(ranked).toEqual(before);
  });

  it('ignore un tri inconnu dans l’adresse', () => {
    expect(['note', 'trajet'].map(parseRankingSort)).toEqual([
      'note',
      'trajet',
    ]);
    expect(
      ['compromis', 'prix', '', 1, null, undefined].map(parseRankingSort),
    ).toEqual(Array.from({ length: 6 }, () => undefined));
  });
});
