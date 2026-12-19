import { describe, expect, it } from 'vitest';
import { scoreFill } from './scoreColor';

const rgb = (color: string): [number, number, number] =>
  [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16)) as [
    number,
    number,
    number,
  ];

/** Luminosité perçue (0 à 255) d'une couleur `#rrggbb`. */
const lightness = (color: string): number => {
  const [r, g, b] = rgb(color);
  return 0.299 * r + 0.587 * g + 0.114 * b;
};

describe('couleur des notes', () => {
  it('garde les repères : vert à 100, jaune à 60, orange à 50', () => {
    expect(scoreFill(100).background).toBe('#059669');
    expect(scoreFill(60).background).toBe('#facc15');
    expect(scoreFill(50).background).toBe('#f97316');
  });

  it('éclaircit le vert de 100 à 70', () => {
    const values = [100, 90, 80, 70].map((score) =>
      lightness(scoreFill(score).background),
    );
    values.slice(1).forEach((value, i) => {
      expect(value).toBeGreaterThan(values[i]!);
    });
    // Un 76 se distingue nettement d'un 100.
    expect(lightness(scoreFill(76).background)).toBeGreaterThan(
      lightness(scoreFill(100).background) + 30,
    );
  });

  it('tend vers le gris sous 50', () => {
    const [r, g, b] = rgb(scoreFill(40).background);
    const [r0, g0, b0] = rgb(scoreFill(50).background);
    // Moins saturé qu'à 50 : écart entre composantes plus faible.
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(
      Math.max(r0, g0, b0) - Math.min(r0, g0, b0),
    );
    expect(scoreFill(10)).toEqual(scoreFill(0));
  });

  it('garde le texte lisible : sombre sur fond clair, blanc sur fond foncé', () => {
    for (let score = 0; score <= 100; score += 5) {
      const { background, color } = scoreFill(score);
      const light = lightness(background) > 150;
      expect(color).toBe(light ? '#1f2937' : '#ffffff');
    }
    expect(scoreFill(100).color).toBe('#ffffff');
    expect(scoreFill(60).color).toBe('#1f2937');
  });
});
