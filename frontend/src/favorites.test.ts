import { describe, expect, it } from 'vitest';
import { parseFavorites, toggled } from './favorites';

const exists = (id: string): boolean => ['bessans', 'chamrousse'].includes(id);

describe('stations favorites', () => {
  it('relit ce qui a été gardé', () => {
    expect(parseFavorites('["chamrousse","bessans"]', exists)).toEqual([
      'chamrousse',
      'bessans',
    ]);
  });

  it('ignore une valeur illisible', () => {
    for (const stored of [
      null,
      '',
      '{',
      'null',
      '42',
      '{"a":1}',
      '"bessans"',
    ]) {
      expect(parseFavorites(stored, exists)).toEqual([]);
    }
  });

  it('ignore les stations disparues, les doublons et ce qui n’est pas un nom', () => {
    expect(
      parseFavorites('["bessans","fermee",3,null,"bessans"]', exists),
    ).toEqual(['bessans']);
    // « toString » n'est pas une station, même si tout objet le connaît.
    expect(parseFavorites('["toString"]', exists)).toEqual([]);
  });

  it('ajoute puis retire', () => {
    const added = toggled(['bessans'], 'chamrousse');
    expect(added).toEqual(['bessans', 'chamrousse']);
    expect(toggled(added, 'bessans')).toEqual(['chamrousse']);
  });
});
