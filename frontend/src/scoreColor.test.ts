import { WORTH_IT_SCORE } from '@ou-skier/shared';
import { describe, expect, it } from 'vitest';
import {
  SCORE_BANDS,
  scoreBand,
  scoreBandRange,
  scoreFill,
  scoreName,
} from './scoreColor';

/** Luminance relative d'une couleur `#rrggbb` (WCAG 2.2). */
const luminance = (color: string): number => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(color.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

const contrast = (a: string, b: string): number => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
};

describe('paliers des notes', () => {
  it('calcule le contraste comme les WCAG', () => {
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });

  it.each(SCORE_BANDS.map((band) => [band.label, band] as const))(
    'garde le texte lisible : %s (4,5:1 au moins)',
    (_label, band) => {
      expect(contrast(band.background, band.color)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('place chaque note dans son palier, bornes comprises', () => {
    const labels = [100, 80, 79, 70, 69, 55, 54, 40, 39, 0].map(
      (score) => scoreBand(score).label,
    );
    expect(labels).toEqual([
      'Très bon',
      'Très bon',
      'Bon',
      'Bon',
      'Correct',
      'Correct',
      'Médiocre',
      'Médiocre',
      'Pas conseillé',
      'Pas conseillé',
    ]);
  });

  it('ne conseille rien sous le seuil du moteur', () => {
    expect(scoreBand(WORTH_IT_SCORE).id).not.toBe('no');
    expect(scoreBand(WORTH_IT_SCORE - 1).id).toBe('no');
  });

  it('donne une couleur différente à chaque palier', () => {
    const colors = SCORE_BANDS.map((band) => scoreFill(band.from).background);
    expect(new Set(colors).size).toBe(SCORE_BANDS.length);
  });

  it('se lit à voix haute avec le mot du palier', () => {
    expect(scoreName(85)).toBe('Note 85 sur 100, très bon');
    expect(scoreName(12)).toBe('Note 12 sur 100, pas conseillé');
  });

  it('décrit les notes couvertes, sans trou entre les paliers', () => {
    expect(SCORE_BANDS.map(scoreBandRange)).toEqual([
      '80 à 100',
      '70 à 79',
      '55 à 69',
      '40 à 54',
      'moins de 40',
    ]);
  });
});
