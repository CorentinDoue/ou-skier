import { describe, expect, it } from 'vitest';
import { forecastAtSlot, slotWindow } from './slots';
import type { DayForecast, Forecast, PracticeScore } from './types';

const score = (value: number): PracticeScore => ({
  score: value,
  snowScore: value,
  weatherScore: value,
  baseFactor: 1,
  surface: 'powder',
  reasons: [],
  warnings: [],
});

const day = (date: string, withSlots: boolean): DayForecast => ({
  date,
  leadDays: 1,
  confidence: 'medium',
  bands: {},
  practices: { piste: score(80) },
  ...(withSlots
    ? {
        slots: [
          { window: [8, 11], bands: {}, practices: { piste: score(40) } },
          { window: [11, 14], bands: {}, practices: { piste: score(90) } },
          { window: [14, 17], bands: {}, practices: { piste: score(60) } },
        ],
      }
    : {}),
});

const forecast: Forecast = {
  generatedAt: '2026-12-19T10:00:00Z',
  today: '2026-12-19',
  sources: {},
  stations: [
    {
      stationId: 'a',
      days: [day('2026-12-20', true), day('2026-12-21', false)],
    },
    { stationId: 'b', days: [day('2026-12-20', false)] },
  ],
};

describe('prévision ramenée à un créneau', () => {
  it('remplace les notes du jour par celles du créneau', () => {
    const atNoon = forecastAtSlot(forecast, '2026-12-20', 1);
    const [a, b] = atNoon.stations;
    expect(a?.days[0]?.practices.piste?.score).toBe(90);
    expect(a?.days[0]?.slots).toBeUndefined();
    // Les autres jours ne changent pas.
    expect(a?.days[1]?.practices.piste?.score).toBe(80);
    // Sans détail, la station n'est pas proposée pour le créneau.
    expect(b?.days).toEqual([]);
  });

  it('donne la fenêtre horaire d’un créneau', () => {
    expect(slotWindow(forecast, '2026-12-20', 2)).toEqual([14, 17]);
    expect(slotWindow(forecast, '2026-12-21', 0)).toBeUndefined();
  });
});
