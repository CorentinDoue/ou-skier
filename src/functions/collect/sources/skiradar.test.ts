import {
  STATIONS_BY_ID,
  mergeObservations,
  type StationObservation,
} from '@ski-planner/shared';
import { describe, expect, it } from 'vitest';
import { fetchSkiradar, toObservation } from './skiradar';

const NOW = new Date('2026-12-19T10:30:00Z');

const ENTRY = {
  id: 'chamrousse',
  url: 'https://skiradar.fr/stations/chamrousse',
  altitudes: { bas: 1400, sommet: 2250 },
  neige: {
    statut: 'partiel',
    basCm: 35,
    hautCm: 85,
    pistesOuvertes: 29,
    pistesTotal: 45,
    remonteesOuvertes: 9,
    remonteesTotal: 14,
    pistesParNiveau: {
      vertes: { ouvertes: 7, total: 7 },
      noires: { ouvertes: 0, total: 9 },
    },
    damage: { declarees: 43, damees: 22 },
    derniereChute: '2026-12-19',
    releveLe: '2026-12-19T10:00:36.000Z',
  },
};

describe('bulletin SkiRadar', () => {
  it('lit pistes, remontées, damage et hauteurs', () => {
    expect(toObservation(ENTRY, NOW)).toMatchObject({
      source: 'skiradar.fr',
      sourceUrl: 'https://skiradar.fr/stations/chamrousse',
      date: '2026-12-19',
      depthTopCm: 85,
      altTopM: 2250,
      depthBottomCm: 35,
      altBottomM: 1400,
      slopes: { open: 29, total: 45 },
      openPct: 64,
      lifts: { open: 9, total: 14 },
      slopesByLevel: {
        green: { open: 7, total: 7 },
        black: { open: 0, total: 9 },
      },
      grooming: { groomed: 22, declared: 43 },
      lastSnowfall: '2026-12-19',
    });
  });

  it('signale un domaine fermé', () => {
    const closed = toObservation(
      {
        id: 'villard-de-lans',
        neige: {
          statut: 'ferme',
          pistesOuvertes: 0,
          releveLe: NOW.toISOString(),
        },
      },
      NOW,
    );
    expect(closed).toMatchObject({ closed: true, openPct: 0 });
    expect(closed?.depthTopCm).toBeUndefined();
  });

  it('écarte un bulletin de la veille ou une fiche sans bulletin', () => {
    const stale = {
      ...ENTRY,
      neige: { ...ENTRY.neige, releveLe: '2026-12-18T10:00:00.000Z' },
    };
    expect(toObservation(stale, NOW)).toBeUndefined();
    expect(
      toObservation({ id: 'col-de-porte', neige: null }, NOW),
    ).toBeUndefined();
  });

  it('parcourt les pages et ne garde que les stations du catalogue', async () => {
    const pages = [
      { totalPages: 2, stations: [{ id: 'ailleurs', neige: ENTRY.neige }] },
      { totalPages: 2, stations: [ENTRY] },
    ];
    const asked: string[] = [];
    const fetchImpl = (async (input: string | URL | Request) => {
      asked.push(String(input));
      return new Response(JSON.stringify(pages[asked.length - 1]));
    }) as typeof fetch;
    const result = await fetchSkiradar(
      [STATIONS_BY_ID['chamrousse']!],
      fetchImpl,
      NOW,
    );
    expect(asked).toHaveLength(2);
    expect(Object.keys(result)).toEqual(['chamrousse']);
  });
});

describe('réunion des bulletins', () => {
  const skipass: StationObservation = {
    source: 'skipass',
    fetchedAt: NOW.toISOString(),
    date: '2026-12-19',
    depthTopCm: 5,
    altTopM: 2070,
    depthBottomCm: 5,
    altBottomM: 1000,
    openPct: 50,
    avalancheRisk: { min: 2, max: 3 },
  };

  it('prend les hauteurs et l’ouverture du premier, complète avec le second', () => {
    const merged = mergeObservations(
      {
        source: 'skiradar.fr',
        fetchedAt: NOW.toISOString(),
        date: '2026-12-19',
        depthTopCm: 50,
        altTopM: 2070,
        depthBottomCm: 5,
        altBottomM: 1036,
        openPct: 69,
      },
      skipass,
    );
    expect(merged).toMatchObject({
      source: 'skiradar.fr, skipass',
      depthTopCm: 50,
      altBottomM: 1036,
      openPct: 69,
      avalancheRisk: { min: 2, max: 3 },
    });
  });

  it('garde les hauteurs du second quand le premier n’en a pas', () => {
    const merged = mergeObservations(
      {
        source: 'skiradar.fr',
        fetchedAt: NOW.toISOString(),
        date: '2026-12-19',
        closed: true,
        openPct: 0,
      },
      skipass,
    );
    expect(merged).toMatchObject({ depthTopCm: 5, closed: true, openPct: 0 });
    expect(mergeObservations(undefined, skipass)).toBe(skipass);
  });
});
