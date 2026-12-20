import { describe, expect, it } from 'vitest';
import { matchesQuery } from './search';

const huez = { name: "L'Alpe d'Huez", massif: 'Grandes Rousses' };
const laux = { name: 'Les 7 Laux', massif: 'Belledonne' };

describe('recherche de stations', () => {
  it('ignore accents, casse, tirets et apostrophes', () => {
    expect(matchesQuery(huez, 'alpe huez')).toBe(true);
    expect(matchesQuery(huez, 'ALPE-D’HUEZ')).toBe(true);
    expect(
      matchesQuery({ name: 'Bessans', massif: 'Haute-Maurienne' }, 'maurienne'),
    ).toBe(true);
    expect(matchesQuery({ name: 'Méribel', massif: 'Vanoise' }, 'meri')).toBe(
      true,
    );
  });

  it('cherche aussi dans le massif, et demande tous les mots', () => {
    expect(matchesQuery(laux, 'belledonne')).toBe(true);
    expect(matchesQuery(laux, '7 laux')).toBe(true);
    expect(matchesQuery(laux, 'laux huez')).toBe(false);
  });

  it('garde tout quand la recherche est vide', () => {
    expect(matchesQuery(laux, '  ')).toBe(true);
  });
});
