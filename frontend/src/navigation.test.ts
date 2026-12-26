import { describe, expect, it } from 'vitest';
import { parseMoment } from './moment';
import { navSearch, parentOf, sectionOf, readSearch } from './navigation';

describe('navigation', () => {
  it('range chaque page sous son entrée', () => {
    expect(sectionOf('/')).toBe('/');
    expect(sectionOf('/jour/2026-12-26')).toBe('/');
    expect(sectionOf('/carte')).toBe('/carte');
    expect(sectionOf('/cartes-postales')).toBe('/');
    expect(sectionOf('/stations')).toBe('/stations');
    expect(sectionOf('/planning')).toBe('/planning');
    expect(sectionOf('/station/chamrousse')).toBe('/stations');
  });

  it('revient à la liste depuis une station', () => {
    expect(parentOf('/station/chamrousse')).toEqual({
      to: '/stations',
      search: {},
    });
  });

  it('revient au même jour, et au même créneau, depuis un classement', () => {
    expect(parentOf('/jour/2026-12-26')).toEqual({
      to: '/',
      search: { d: '2026-12-26' },
    });
    expect(parentOf('/jour/2026-12-20', { c: 2 })).toEqual({
      to: '/',
      search: { d: '2026-12-20', c: 2 },
    });
  });

  it('revient aux recommandations, au même moment, depuis la carte', () => {
    expect(parentOf('/carte', { d: '2026-12-21', c: 1 })).toEqual({
      to: '/',
      search: { d: '2026-12-21', c: 1 },
    });
    expect(parentOf('/carte')).toEqual({ to: '/', search: {} });
  });

  it('garde le moment d’une entrée à l’autre', () => {
    const search = { d: '2026-12-21', c: 1 };
    expect(navSearch('/carte', '/', search)).toEqual(search);
    expect(navSearch('/', '/carte', search)).toEqual(search);
    expect(navSearch('/carte', '/jour/2026-12-26', { p: 'piste' })).toEqual({
      d: '2026-12-26',
    });
    // La même entrée revient au moment par défaut ; ailleurs, rien à garder.
    expect(navSearch('/', '/', search)).toEqual({});
    expect(navSearch('/stations', '/', search)).toEqual({});
    expect(navSearch('/planning', '/', search)).toEqual({});
    expect(navSearch('/', '/planning')).toEqual({});
    expect(navSearch('/carte', '/station/chamrousse', { v: 'avenir' })).toEqual(
      {},
    );
    expect(
      navSearch('/', '/station/chamrousse', { v: 'avenir', ...search }),
    ).toEqual(search);
  });

  it('retombe sur l’accueil pour une adresse inconnue', () => {
    expect(parentOf('/jour/samedi')).toEqual({ to: '/', search: {} });
    expect(parentOf('/ailleurs')).toEqual({ to: '/', search: {} });
  });
});

describe('paramètres invalides', () => {
  it('n’arrivent pas à la page, même recollés par le routeur', () => {
    const read = readSearch<{ d?: string; c?: number }>(
      ['d', 'c'],
      parseMoment,
    );
    const raw = { d: '2026-12-26', c: 9, autre: 'x' };
    // Ce que fait le routeur des deux valeurs.
    expect({ ...raw, ...read(raw) }).toEqual({ d: '2026-12-26', autre: 'x' });
    expect(read({})).toEqual({});
  });
});
