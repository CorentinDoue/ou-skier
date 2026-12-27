import { describe, expect, it } from 'vitest';
import { formatSun, lineSafe } from './format';

describe('lineSafe', () => {
  it('garde le « / » d’un nom avec ce qui le précède', () => {
    expect(lineSafe('Tignes / Val d’Isère')).toBe('Tignes\u00a0/ Val d’Isère');
  });

  it('garde un nombre avec son unité', () => {
    expect(lineSafe('+6 cm en 24 h · 1450 m · −2 °C')).toBe(
      '+6\u00a0cm en 24\u00a0h · 1450\u00a0m · −2\u00a0°C',
    );
  });

  it('laisse le reste se couper', () => {
    expect(lineSafe('Éclaircies, 2 modèles en désaccord')).toBe(
      'Éclaircies, 2 modèles en désaccord',
    );
  });
});

describe('formatSun', () => {
  it('arrondit à dix minutes', () => {
    expect(formatSun(3.7)).toBe('3\u00a0h\u00a040');
    expect(formatSun(0.5)).toBe('30\u00a0min');
    expect(formatSun(0.05)).toBe('aucun');
  });
});
