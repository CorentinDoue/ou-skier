import { describe, expect, it } from 'vitest';
import { niceStep, onHourlyAxis, segmentsOf, stepColor } from './charts';

describe('graphiques', () => {
  it('coupe une ligne là où il manque des valeurs', () => {
    expect(segmentsOf([1, 2, null, null, 5, null, 7, 8])).toEqual([
      [
        { index: 0, value: 1 },
        { index: 1, value: 2 },
      ],
      [{ index: 4, value: 5 }],
      [
        { index: 6, value: 7 },
        { index: 7, value: 8 },
      ],
    ]);
    expect(segmentsOf([null, null])).toEqual([]);
  });

  it('choisit un pas de graduation rond, sans traits serrés', () => {
    // 1 300 m d'écart : de 500 en 500 m, plus de 200 en 200 m.
    expect(niceStep(1300)).toBe(500);
    expect(niceStep(16)).toBe(5);
    expect(niceStep(60)).toBe(20);
  });

  it('place des valeurs de six heures sur l’axe horaire', () => {
    const values = onHourlyAxis('2026-12-19T00:00', 20, [
      { time: '2026-12-19T00:00', value: 1200 },
      { time: '2026-12-19T06:00', value: 1800 },
      // Sec de 12 h à 12 h : pas de valeur, la ligne s'interrompt.
      { time: '2026-12-19T12:00', value: undefined },
      { time: '2026-12-19T18:00', value: 1500 },
    ]);
    expect(values[0]).toBe(1200);
    expect(values[3]).toBe(1500);
    expect(values[6]).toBe(1800);
    expect(values.slice(7, 18).every((value) => value === null)).toBe(true);
    expect(values[18]).toBe(1500);
  });

  it('colore une valeur selon son palier', () => {
    const steps = [
      { from: -Infinity, color: 'vert' },
      { from: 0, color: 'rouge' },
    ];
    expect(stepColor(steps, -3)).toBe('vert');
    expect(stepColor(steps, 0)).toBe('rouge');
  });
});
