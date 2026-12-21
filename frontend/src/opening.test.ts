import { describe, expect, it } from 'vitest';
import { openingOf } from './opening';

const TODAY = '2026-12-20';
const seen = (status?: 'open' | 'partial' | 'closed', date = TODAY) => ({
  date,
  ...(status ? { status } : {}),
});

describe('ouverture du domaine', () => {
  it('se dit telle quelle pour aujourd’hui', () => {
    expect(openingOf(seen('partial'), TODAY, TODAY)?.label).toBe(
      'Partiellement ouvert',
    );
    expect(openingOf({ date: TODAY, closed: true }, TODAY, TODAY)).toEqual({
      status: 'closed',
      label: 'Domaine alpin fermé',
    });
  });

  it('est datée quand la fiche montre un autre jour', () => {
    expect(openingOf(seen('open'), '2026-12-26', TODAY)?.label).toBe(
      'Aujourd’hui : ouvert',
    );
  });

  it('donne la date d’un relevé qui n’est pas du jour', () => {
    expect(openingOf(seen('closed', '2026-12-19'), TODAY, TODAY)?.label).toBe(
      'Relevé du samedi 19 décembre : domaine alpin fermé',
    );
  });

  it('se tait sans relevé ou sans état publié', () => {
    expect(openingOf(undefined, TODAY, TODAY)).toBeUndefined();
    expect(openingOf(seen(), TODAY, TODAY)).toBeUndefined();
  });
});
