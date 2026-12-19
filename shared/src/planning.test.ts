import { describe, expect, it } from 'vitest';
import { horizonDates, planDay, rankingScore } from './planning';
import type { Forecast, PracticeScore } from './types';

describe('horizonDates', () => {
  it('un samedi, le week-end prochain est celui de la semaine suivante', () => {
    const horizons = horizonDates('2026-12-19');
    expect(horizons.tomorrow).toEqual(['2026-12-20']);
    expect(horizons.week).toHaveLength(7);
    expect(horizons.nextWeekend).toEqual(['2026-12-26', '2026-12-27']);
    expect(horizons.weekendAfter).toEqual(['2027-01-02', '2027-01-03']);
  });

  it('en semaine, le week-end prochain est celui qui arrive', () => {
    expect(horizonDates('2026-12-23').nextWeekend).toEqual([
      '2026-12-26',
      '2026-12-27',
    ]);
  });

  it('un dimanche, le week-end prochain commence six jours plus tard', () => {
    expect(horizonDates('2026-12-20').nextWeekend).toEqual([
      '2026-12-26',
      '2026-12-27',
    ]);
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
  it('retire des points selon le temps de route', () => {
    expect(rankingScore(80, 30)).toBe(80);
    expect(rankingScore(80, 130)).toBe(72);
  });

  it('depuis Grenoble, la route départage des notes proches', () => {
    const plan = planDay(forecast, '2026-12-19', 'grenoble');
    expect(plan.byPractice.piste?.station.id).toBe('chamrousse');
    expect(plan.byPractice.nordic?.station.id).toBe('les-saisies');
    expect(plan.best?.practice).toBe('nordic');
    expect(plan.best?.station.id).toBe('les-saisies');
  });

  it('depuis Praz, Les Saisies passent devant partout', () => {
    const plan = planDay(forecast, '2026-12-19', 'praz');
    expect(plan.byPractice.piste?.station.id).toBe('les-saisies');
  });
});
