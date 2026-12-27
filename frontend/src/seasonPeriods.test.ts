import { describe, expect, it } from 'vitest';
import { PERIODS, seasonPeriods } from './seasonPeriods';

type Day = { snow?: number; rain?: number; temp?: number | null };
const periodsOf = (days: Day[]) =>
  seasonPeriods({
    snowCm: days.map((day) => day.snow ?? 0),
    rainMm: days.map((day) => day.rain ?? 0),
    tMinC: days.map(({ temp = -5 }) => (temp === null ? null : temp - 3)),
    tMaxC: days.map(({ temp = -5 }) => (temp === null ? null : temp + 3)),
  }).map(({ kind, from, to }) => `${kind} ${from}-${to}`);
const repeat = (count: number, ...days: Day[]): Day[] =>
  Array.from({ length: count }, () => days).flat();

describe('seasonPeriods', () => {
  it('résume une alternance de pluie et de chaud en pluie', () => {
    expect(
      periodsOf(repeat(5, { rain: 8, temp: 6 }, { temp: 8 }, { temp: 8 })),
    ).toEqual(['rain 0-14']);
  });

  it('résume le froid et quelques flocons en froid', () => {
    expect(periodsOf(repeat(4, { snow: 3 }, {}, {}, {}))).toEqual([
      'cold 0-15',
    ]);
  });

  it('garde une grosse chute, même d’un seul jour', () => {
    expect(
      periodsOf([...repeat(10, {}), { snow: 30 }, ...repeat(10, {})]),
    ).toEqual(['cold 0-8', 'snow 9-12', 'cold 13-20']);
  });

  it('garde un épisode de pluie au milieu du froid', () => {
    expect(
      periodsOf([...repeat(8, {}), { rain: 25, temp: 3 }, ...repeat(8, {})]),
    ).toEqual(['cold 0-6', 'rain 7-10', 'cold 11-16']);
  });

  it('ne cache pas la pluie qui précède une grosse chute', () => {
    expect(
      periodsOf([
        ...repeat(4, { rain: 12, snow: 2, temp: 2 }),
        ...repeat(5, { snow: 20, rain: 1 }),
      ]),
    ).toEqual(['rain 0-3', 'snow 4-8']);
  });

  it('ignore un redoux d’un jour, et suit la veille sans mesure', () => {
    expect(
      periodsOf([
        ...repeat(6, {}),
        { temp: 4 },
        ...repeat(6, {}),
        { temp: null },
        ...repeat(6, { temp: 5 }),
      ]),
    ).toEqual(['cold 0-13', 'warm 14-19']);
    expect(periodsOf(repeat(3, { temp: null }))).toEqual([]);
  });

  it('ne laisse aucune période trop courte ni aucun trou', () => {
    const days = Array.from({ length: 200 }, (_, index) => ({
      temp: 8 * Math.sin(index * 1.7) + 4 * Math.sin(index / 9),
      snow: index % 7 === 0 ? 14 : 0,
      rain: index % 11 === 0 ? 12 : 0,
    }));
    const periods = seasonPeriods({
      snowCm: days.map((day) => day.snow),
      rainMm: days.map((day) => day.rain),
      tMinC: days.map((day) => day.temp - 2),
      tMaxC: days.map((day) => day.temp + 2),
    });
    let next = 0;
    for (const { from, to } of periods) {
      expect(from).toBe(next);
      expect(to - from + 1).toBeGreaterThanOrEqual(PERIODS.minDays);
      next = to + 1;
    }
    expect(next).toBe(200);
  });
});
