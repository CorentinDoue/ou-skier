import { describe, expect, it } from 'vitest';
import { hourSky, isNight } from './hourSky';

describe('la nuit', () => {
  const nights = (date: string): number[] =>
    Array.from({ length: 24 }, (_, hour) => hour).filter((hour) =>
      isNight(date, hour),
    );

  it('suit la saison, à l’heure de Paris', () => {
    // Le 21 décembre, soleil de 8 h 15 à 16 h 55 environ.
    expect(isNight('2026-12-21', 7)).toBe(true);
    expect(isNight('2026-12-21', 9)).toBe(false);
    expect(isNight('2026-12-21', 16)).toBe(false);
    expect(isNight('2026-12-21', 18)).toBe(true);
    // Le 21 juin, de 5 h 50 à 21 h 30.
    expect(isNight('2026-06-21', 4)).toBe(true);
    expect(isNight('2026-06-21', 7)).toBe(false);
    expect(isNight('2026-06-21', 20)).toBe(false);
    expect(isNight('2026-06-21', 22)).toBe(true);
  });

  it('passe à l’heure d’été avec les horloges', () => {
    // Nuit du 27 au 28 mars 2027 : le soleil se couche une heure plus tard.
    expect(isNight('2027-03-27', 19)).toBe(true);
    expect(isNight('2027-03-28', 19)).toBe(false);
    expect(nights('2027-03-28')).toHaveLength(nights('2027-03-27').length);
  });
});

describe('ciel d’une heure', () => {
  /** Une journée de vingt-quatre heures identiques, depuis minuit. */
  const day = (
    change: Partial<{
      snow: number;
      rain: number;
      sun: number;
      layer: 'clear' | 'in' | 'above' | 'below' | '';
    }> = {},
  ) => {
    const fill = <T>(value: T): T[] => Array.from({ length: 24 }, () => value);
    return {
      start: '2026-12-21T00:00',
      snowCm: fill(change.snow ?? 0),
      rainMm: fill(change.rain ?? 0),
      sunPct: fill(change.sun ?? 0),
      cloudLayer: fill(change.layer ?? 'clear'),
    };
  };

  it('ne dessine pas la nuit comme un ciel couvert', () => {
    expect(hourSky(day(), 22)).toBe('night');
    expect(hourSky(day({ layer: '' }), 3)).toBe('night');
    // Au-dessus des nuages, il fait nuit aussi.
    expect(hourSky(day({ layer: 'above' }), 22)).toBe('night');
    // Le jour, sans soleil, c'est bien couvert.
    expect(hourSky(day(), 12)).toBe('cloud');
  });

  it('garde la nuit ce qui change la sortie : neige, pluie, nuages', () => {
    expect(hourSky(day({ snow: 0.3 }), 22)).toBe('snow');
    expect(hourSky(day({ rain: 0.3 }), 22)).toBe('rain');
    expect(hourSky(day({ layer: 'in' }), 22)).toBe('fog');
    expect(hourSky(day({ layer: 'below' }), 22)).toBe('cloud');
  });

  it('ne change rien le jour', () => {
    expect(hourSky(day({ sun: 80 }), 12)).toBe('sun');
    expect(hourSky(day({ sun: 30 }), 12)).toBe('partly');
    expect(hourSky(day({ sun: 80, layer: 'above' }), 12)).toBe('above');
  });
});
