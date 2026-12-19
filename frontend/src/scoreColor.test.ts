import { describe, expect, it } from 'vitest';
import { scoreFill } from './scoreColor';

/** Luminosité perçue (0 à 255) d'une couleur `#rrggbb`. */
const lightness = (color: string): number => {
  const [r, g, b] = [1, 3, 5].map((at) =>
    parseInt(color.slice(at, at + 2), 16),
  ) as [number, number, number];
  return 0.299 * r + 0.587 * g + 0.114 * b;
};

describe('couleur des notes', () => {
  it('garde les repères : orange à 40, vert clair à 60, vert à 75', () => {
    expect(scoreFill(40).background).toBe('#f59e0b');
    expect(scoreFill(60).background).toBe('#65a30d');
    expect(scoreFill(75).background).toBe('#16a34a');
  });

  it('distingue nettement une bonne note d’une note parfaite', () => {
    expect(lightness(scoreFill(76).background)).toBeGreaterThan(
      lightness(scoreFill(100).background) + 40,
    );
  });

  it('fonce régulièrement de 60 à 100', () => {
    const values = [60, 70, 80, 90, 100].map((score) =>
      lightness(scoreFill(score).background),
    );
    values.slice(1).forEach((value, i) => {
      expect(value).toBeLessThan(values[i]!);
    });
  });

  it('reste gris sous 40', () => {
    expect(scoreFill(39)).toEqual(scoreFill(0));
    expect(scoreFill(39).color).not.toBe('#ffffff');
  });
});
