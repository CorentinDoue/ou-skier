import { describe, expect, it } from 'vitest';
import { segmentsOf, stepColor } from './charts';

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

  it('colore une valeur selon son palier', () => {
    const steps = [
      { from: -Infinity, color: 'vert' },
      { from: 0, color: 'rouge' },
    ];
    expect(stepColor(steps, -3)).toBe('vert');
    expect(stepColor(steps, 0)).toBe('rouge');
  });
});
