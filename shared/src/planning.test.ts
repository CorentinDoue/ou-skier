import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DEPARTURES,
  pickBest,
  planDay,
  planningDates,
  rankStations,
  toDeparture,
  type Departure,
} from './planning';
import { STATIONS, STATIONS_BY_ID } from './stations';
import type { Forecast, Origin, PracticeScore } from './types';

describe('planningDates', () => {
  it('propose seize jours à partir d’aujourd’hui', () => {
    const dates = planningDates('2026-12-19');
    expect(dates).toHaveLength(16);
    expect(dates[0]).toBe('2026-12-19');
    expect(dates[15]).toBe('2027-01-03');
  });
});

// Départs de test, aux temps de route du catalogue.
const fromCatalog = (name: string, origin: Origin): Departure => ({
  id: origin,
  name,
  min: Object.fromEntries(
    STATIONS.map((station) => [station.id, station.driveMin[origin]]),
  ),
});
const GRENOBLE = fromCatalog('Grenoble', 'grenoble');
const PRAZ = fromCatalog('Praz-sur-Arly', 'praz');

describe('départ par défaut', () => {
  it('propose Grenoble, avec un temps de route vers chaque station', () => {
    expect(DEFAULT_DEPARTURES.map((item) => item.name)).toEqual(['Grenoble']);
    for (const station of STATIONS) {
      expect(DEFAULT_DEPARTURES[0]?.min[station.id], station.id).toBeTypeOf(
        'number',
      );
    }
  });
});

const result = (score: number): PracticeScore => ({
  score,
  snowScore: score,
  weatherScore: score,
  baseFactor: 1,
  surface: 'packed',
  reasons: [],
  warnings: [],
});

const forecast: Forecast = {
  generatedAt: '2026-12-19T06:00:00.000Z',
  today: '2026-12-19',
  sources: {},
  stations: [
    {
      stationId: 'chamrousse',
      days: [
        {
          date: '2026-12-19',
          leadDays: 0,
          confidence: 'high',
          bands: {},
          practices: {
            nordic: result(60),
            piste: result(70),
            powder: result(20),
          },
        },
      ],
    },
    {
      stationId: 'les-saisies',
      days: [
        {
          date: '2026-12-19',
          leadDays: 0,
          confidence: 'high',
          bands: {},
          practices: {
            nordic: result(85),
            piste: result(74),
            powder: result(30),
          },
        },
      ],
    },
  ],
};

describe('planDay', () => {
  it('classe avec la même règle que la recommandation', () => {
    const ranked = rankStations(forecast, '2026-12-19', 'piste', GRENOBLE);
    // Chamrousse (70, plus près) devant Les Saisies (74, une heure de plus).
    expect(ranked.map((item) => item.station.id)).toEqual([
      'chamrousse',
      'les-saisies',
    ]);
    expect(ranked[0]?.station.id).toBe(
      planDay(forecast, '2026-12-19', GRENOBLE, 'piste').best?.station.id,
    );
  });

  it('depuis Grenoble, on ne fait la route que si elle paie', () => {
    const plan = planDay(forecast, '2026-12-19', GRENOBLE);
    // Piste : 74 aux Saisies contre 70 à Chamrousse, une heure plus près.
    expect(plan.byPractice.piste?.station.id).toBe('chamrousse');
    // Nordique : 85 contre 60, la route se justifie.
    expect(plan.byPractice.nordic?.station.id).toBe('les-saisies');
    expect(plan.best?.practice).toBe('nordic');
    expect(plan.best?.station.id).toBe('les-saisies');
    // Ici la meilleure note est aussi le meilleur compromis.
    expect(plan.topConditions?.station.id).toBe('les-saisies');
    expect(plan.topConditions?.practice).toBe('nordic');
  });

  it('restreint à une pratique sur demande', () => {
    const plan = planDay(forecast, '2026-12-19', GRENOBLE, 'piste');
    expect(plan.best?.station.id).toBe('chamrousse');
    expect(Object.keys(plan.byPractice)).toEqual(['piste']);
    // Meilleure note en piste : Les Saisies (74), plus loin que le
    // compromis retenu (Chamrousse, 70).
    expect(plan.topConditions?.station.id).toBe('les-saisies');
    expect(plan.topConditions?.result.score).toBe(74);
  });

  it('depuis Praz, Les Saisies passent devant partout', () => {
    const plan = planDay(forecast, '2026-12-19', PRAZ);
    expect(plan.byPractice.piste?.station.id).toBe('les-saisies');
  });
});

describe('pickBest', () => {
  const candidate = (score: number, driveMin: number) => ({
    station: STATIONS_BY_ID['chamrousse']!,
    practice: 'piste' as const,
    day: forecast.stations[0]!.days[0]!,
    result: result(score),
    driveMin,
  });

  it('à note à peu près égale, garde la plus proche', () => {
    expect(pickBest([candidate(80, 120), candidate(77, 45)])?.driveMin).toBe(
      45,
    );
  });

  it('s’éloigne quand la qualité gagnée paie la route', () => {
    // 60 minutes de plus demandent 5 + 6 = 11 points.
    expect(pickBest([candidate(60, 45), candidate(70, 105)])?.driveMin).toBe(
      45,
    );
    expect(pickBest([candidate(60, 45), candidate(72, 105)])?.driveMin).toBe(
      105,
    );
  });
});

describe('table des temps de route', () => {
  it('donne les minutes par station et ignore les trajets sans itinéraire', () => {
    const table = {
      generatedAt: '2026-12-19T00:00:00.000Z',
      stations: ['chamrousse', 'les-saisies'],
      origins: [
        {
          id: '69123',
          name: 'Lyon',
          kind: 'city' as const,
          lat: 45.758,
          lon: 4.835,
          min: [95, -1],
        },
      ],
    };
    const lyon = toDeparture(table, table.origins[0]!);
    expect(lyon.min).toEqual({ chamrousse: 95 });
    // La position suit, pour placer le départ sur la carte.
    expect([lyon.lat, lyon.lon]).toEqual([45.758, 4.835]);
    // Les Saisies, sans itinéraire, ne sont pas proposées.
    const plan = planDay(forecast, '2026-12-19', lyon);
    expect(plan.byPractice.nordic?.station.id).toBe('chamrousse');
  });

  it('indique l’accès retenu quand ce n’est pas l’accès principal', () => {
    const table = {
      generatedAt: '2026-12-19T00:00:00.000Z',
      stations: ['chamrousse', 'les-saisies'],
      origins: [
        {
          id: '73054',
          name: 'Bourg-Saint-Maurice',
          kind: 'city' as const,
          lat: 45.618,
          lon: 6.769,
          min: [150, 60],
          via: { 'les-saisies': 'Hauteluce' },
        },
      ],
    };
    const departure = toDeparture(table, table.origins[0]!);
    const ranked = rankStations(forecast, '2026-12-19', 'nordic', departure);
    const via = (id: string) =>
      ranked.find((entry) => entry.station.id === id)?.via;
    expect(via('les-saisies')).toBe('Hauteluce');
    expect(via('chamrousse')).toBeUndefined();
  });
});
