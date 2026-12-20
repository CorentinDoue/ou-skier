import { describe, expect, it } from 'vitest';
import { MIN_PIN_GAP, PIN_SIZE, numberedPins, type PinPoint } from './mapPins';

const pin = (id: string, score: number, x: number, y = 0): PinPoint => ({
  id,
  score,
  x,
  y,
});

describe('pastilles de la carte', () => {
  it('garde la mieux notée de deux voisines, puis les deux en zoomant', () => {
    const points = [pin('a', 60, 0), pin('b', 85, 10)];
    expect([...numberedPins(points)]).toEqual(['b']);
    const zoomed = points.map((point) => ({ ...point, x: point.x * 2 }));
    expect([...numberedPins(zoomed)].sort()).toEqual(['a', 'b']);
  });

  it('ne chiffre pas une station sous le seuil', () => {
    expect([...numberedPins([pin('a', 39, 0), pin('b', 40, 100)])]).toEqual([
      'b',
    ]);
  });

  it('une station réduite à un point ne prive pas ses voisines', () => {
    // « b » cède à « a » ; « c », loin de « a », garde sa note.
    const points = [pin('a', 90, 0), pin('b', 80, 12), pin('c', 70, 24)];
    expect([...numberedPins(points)]).toEqual(['a', 'c']);
  });

  it('deux pastilles chiffrées se recouvrent toujours de moins de moitié', () => {
    expect(MIN_PIN_GAP).toBeGreaterThan(PIN_SIZE / 2);
  });
});
