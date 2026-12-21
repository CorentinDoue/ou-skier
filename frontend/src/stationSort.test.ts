import { describe, expect, it } from 'vitest';
import { parseStationSort, sortStations } from './stationSort';

const rows = [
  { name: 'Valmorel', score: 80, driveMin: 90 },
  { name: 'Écrins', score: undefined, driveMin: 30 },
  { name: 'Autrans', score: 80, driveMin: 45 },
  { name: 'Flaine', score: 95, driveMin: undefined },
  { name: 'Dormillouse', score: 60, driveMin: undefined },
];
const names = (sort: Parameters<typeof sortStations>[1]) =>
  sortStations(rows, sort).map((row) => row.name);

describe('tri de la liste des stations', () => {
  it('par distance, sans itinéraire à la fin', () => {
    expect(names('distance')).toEqual([
      'Écrins',
      'Autrans',
      'Valmorel',
      'Dormillouse',
      'Flaine',
    ]);
  });

  it('par note, la plus proche d’abord à note égale', () => {
    expect(names('note')).toEqual([
      'Flaine',
      'Autrans',
      'Valmorel',
      'Dormillouse',
      'Écrins',
    ]);
  });

  it('par nom, sans tenir compte des accents', () => {
    expect(names('nom')).toEqual([
      'Autrans',
      'Dormillouse',
      'Écrins',
      'Flaine',
      'Valmorel',
    ]);
  });

  it('ignore un tri inconnu dans l’adresse', () => {
    expect(['note', 'nom'].map(parseStationSort)).toEqual(['note', 'nom']);
    expect(['distance', 'prix', 2, undefined].map(parseStationSort)).toEqual(
      Array.from({ length: 4 }, () => undefined),
    );
  });
});
