import { describe, expect, it } from 'vitest';
import {
  FOCUS_SIZE,
  MIN_PIN_GAP,
  PIN_SIZE,
  numberedPins,
  type PinPoint,
} from './mapPins';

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

  it('chiffre toujours la station mise en avant, même mal notée', () => {
    const points = [pin('a', 20, 0), pin('b', 90, 12), pin('c', 60, 60)];
    expect([...numberedPins(points, 'a')]).toEqual(['a', 'c']);
    expect([...numberedPins(points)]).toEqual(['b', 'c']);
  });

  it('laisse à la station mise en avant la place de sa grande pastille', () => {
    const beside = MIN_PIN_GAP + (FOCUS_SIZE - PIN_SIZE) / 2;
    const points = (gap: number) => [pin('a', 60, 0), pin('b', 50, gap)];
    expect(numberedPins(points(beside - 1), 'a').has('b')).toBe(false);
    expect(numberedPins(points(beside), 'a').has('b')).toBe(true);
  });

  it('une station mise en avant absente de la carte ne change rien', () => {
    const points = [pin('a', 60, 0), pin('b', 85, 10)];
    expect(numberedPins(points, 'ailleurs')).toEqual(numberedPins(points));
  });

  it('deux pastilles chiffrées se recouvrent toujours de moins de moitié', () => {
    expect(MIN_PIN_GAP).toBeGreaterThan(PIN_SIZE / 2);
  });
});
