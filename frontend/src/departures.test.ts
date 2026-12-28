import type { Departure, OriginsTable } from '@ou-skier/shared';
import { describe, expect, it } from 'vitest';
import { refreshDepartures } from './departures';

const table: OriginsTable = {
  generatedAt: '2026-12-27T00:00:00.000Z',
  stations: ['chamrousse', 'val-thorens'],
  origins: [
    {
      id: '74056',
      name: 'Chamonix-Mont-Blanc',
      kind: 'city',
      lat: 45.9236,
      lon: 6.8703,
      min: [150, 130],
    },
  ],
};

describe('refreshDepartures', () => {
  it('reprend les temps et la position de la table', () => {
    const saved: Departure = {
      id: '74056',
      name: 'Chamonix-Mont-Blanc',
      lat: 45.9,
      lon: 6.9,
      min: { chamrousse: 200, 'val-thorens': 180 },
      via: { 'val-thorens': 'Saint-Martin-de-Belleville' },
    };
    expect(refreshDepartures([saved], table)).toEqual([
      {
        id: '74056',
        name: 'Chamonix-Mont-Blanc',
        lat: 45.9236,
        lon: 6.8703,
        min: { chamrousse: 150, 'val-thorens': 130 },
      },
    ]);
  });

  it('garde un départ absent de la table, et l’ordre des départs', () => {
    const gone: Departure = { id: '99999', name: 'Ailleurs', min: {} };
    const known: Departure = { id: '74056', name: 'Chamonix', min: {} };
    expect(
      refreshDepartures([gone, known], table).map(({ name }) => name),
    ).toEqual(['Ailleurs', 'Chamonix-Mont-Blanc']);
  });
});
