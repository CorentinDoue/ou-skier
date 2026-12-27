import {
  STATIONS_BY_ID,
  scorePractice,
  type BandDay,
  type PracticeScore,
} from '@ou-skier/shared';
import { describe, expect, it } from 'vitest';
import { LOWERS_SCORE, reasonsBeside, whyOf } from './why';

const result: PracticeScore = {
  score: 85,
  snowScore: 90,
  weatherScore: 80,
  baseFactor: 1,
  surface: 'freshPacked',
  reasons: ['Fine couche fraîche'],
  warnings: ['Vent fort'],
};

const band: BandDay = {
  altM: 2000,
  avalancheRisk: 3,
  surface: 'freshPacked',
  powderCm: 7,
  coldCm: 0,
  drift: 0,
  wetness: 0,
  snow24hCm: 7,
  snow72hCm: 7,
  snowDayCm: 0,
  rainDayMm: 0,
  precipDayMm: 0,
  tMinNightC: -8,
  tMaxDayC: 0,
  tMeanDayC: -3,
  gustMaxKmh: 20,
  windMeanKmh: 10,
  sunFrac: 0.9,
  depthCm: 51,
  freezingLevelM: 1500,
  weather: { alpine: 80, nordic: 80 },
  bestWindow: { alpine: [11, 14], nordic: [11, 14] },
  modelsDisagree: false,
};

const day = {
  date: '2026-12-26',
  confidence: 'low' as const,
  bands: { high: band },
  practices: { piste: result },
};
const station = { id: 'bessans', name: 'Bessans' };

describe('pourquoi cette note', () => {
  it('réunit la station, le moment, la neige et la météo', () => {
    expect(whyOf(station, 'piste', day)).toEqual({
      station,
      practice: 'piste',
      moment: 'Samedi 26 décembre',
      search: { d: '2026-12-26' },
      confidence: 'low',
      result,
      snow: 'fine couche fraîche',
      weather: 'soleil',
      avalancheRisk: 3,
    });
  });

  it('précise le créneau', () => {
    const why = whyOf(station, 'piste', day, { slot: 2, window: [14, 17] });
    expect(why?.moment).toBe('Samedi 26 décembre · 14\u00a0h–\u206017\u00a0h');
    expect(why?.search).toEqual({ d: '2026-12-26', c: 2 });
  });

  it('ne dit rien d’une pratique absente, ni d’un risque inconnu', () => {
    expect(whyOf(station, 'nordic', day)).toBeUndefined();
    const bare = whyOf(station, 'piste', { ...day, bands: {} });
    expect(bare).not.toHaveProperty('avalancheRisk');
    expect(bare?.weather).toBe('non connue');
  });
});

describe('ce qui fait baisser la note', () => {
  it('ne parle que des règles de la discipline', () => {
    // Le nordique ne dépend ni des remontées ni du risque d'avalanche.
    expect(LOWERS_SCORE.nordic).toContain('pistes de fond');
    expect(LOWERS_SCORE.nordic).not.toMatch(/remontées|rafales|avalanche/);
    expect(LOWERS_SCORE.piste).toContain('rafales');
    expect(LOWERS_SCORE.piste).not.toMatch(/avalanche|pistes de fond/);
    expect(LOWERS_SCORE.powder).toContain('avalanche');
    expect(LOWERS_SCORE.powder).not.toContain('en partie');
  });
});

describe('raisons à côté des conditions chiffrées', () => {
  /** Ce que le moteur écrit vraiment pour une journée. */
  const written = (change: Partial<BandDay>): string[] => {
    const changed = { ...band, ...change };
    return scorePractice({
      practice: 'piste',
      station: STATIONS_BY_ID['chamrousse']!,
      date: '2026-12-26',
      leadDays: 5,
      bands: { low: changed, high: changed },
    })!.reasons;
  };

  it('retire la fraîche et la température, garde le reste', () => {
    for (const tMeanDayC of [-10.4, -0.2, 0, 6]) {
      const reasons = written({
        tMeanDayC,
        powderCm: 21,
        drift: 0.5,
        snow24hCm: 4,
        snowDayCm: 3,
        gustMaxKmh: 55,
      });
      // Les deux mentions sont bien là, sinon ce test ne prouverait rien.
      expect(reasons).toContain('21 cm de fraîche à 2000 m');
      expect(reasons.at(-1)).toMatch(/°C$/);
      expect(reasonsBeside(reasons)).toEqual([
        'Fine couche fraîche',
        'Neige travaillée par le vent',
        '+4 cm en 24 h',
        'Neige en journée (3 cm)',
        'Grand soleil',
        'Rafales 55 km/h',
      ]);
    }
  });
});
