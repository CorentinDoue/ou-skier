import { describe, expect, it } from 'vitest';
import { seasonDay } from './seasonDay';

const day = (
  snow: number | null,
  rain: number | null,
  min: number | null,
  max: number | null,
) =>
  seasonDay({ snowCm: [snow], rainMm: [rain], tMinC: [min], tMaxC: [max] }, 0);

describe('seasonDay', () => {
  it('retient ce qui est tombé, le plus lourd en tête', () => {
    expect(day(12, 0, -5, -1)).toBe('snow');
    expect(day(0, 8, 2, 6)).toBe('rain');
    expect(day(3, 20, 0, 4)).toBe('rain');
    expect(day(20, 3, -1, 2)).toBe('snow');
  });

  it('sinon la température', () => {
    expect(day(0.4, 0.2, 2, 9)).toBe('thaw');
    expect(day(0, 0, -3, 4)).toBe('mild');
    expect(day(0, 0, -9, -2)).toBe('frost');
  });

  it('dit quand rien n’a été mesuré', () => {
    expect(day(null, null, null, null)).toBe('unknown');
    expect(day(null, null, -9, -2)).toBe('frost');
  });
});
