import { describe, expect, it } from 'vitest';
import { niceStep, segmentsOf, stepColor } from './charts';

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

  it('colore une valeur selon son palier', () => {
    const steps = [
      { from: -Infinity, color: 'vert' },
      { from: 0, color: 'rouge' },
    ];
    expect(stepColor(steps, -3)).toBe('vert');
    expect(stepColor(steps, 0)).toBe('rouge');
  });
});
