import { describe, expect, it } from 'vitest';
import type { HourlyInput } from '../types';
import { trackDepth, type MeasuredDepth } from './depth';
import { simulateSnowpack } from './snowpack';

const pad = (value: number): string => String(value).padStart(2, '0');

/** Quatre jours froids et secs, puis 10 mm de neige le dernier après-midi. */
const hours: HourlyInput[] = Array.from({ length: 96 }, (_, index) => ({
  time: `2026-12-${pad(16 + Math.floor(index / 24))}T${pad(index % 24)}:00`,
  tempC: -5,
  wetBulbC: -6,
  precipMm: index >= 84 && index < 94 ? 1 : 0,
  windKmh: 5,
  gustKmh: 10,
  cloudPct: 100,
  cloudLowPct: 50,
  sunshineS: 0,
  swRadWm2: 0,
  freezingLevelM: 800,
}));
const snow = simulateSnowpack(hours);
const observed = { cm: 80, date: '2026-12-19' };
const at = (depths: (number | null)[], time: string): number | null =>
  depths[hours.findIndex((hour) => hour.time === time)] ?? null;

describe('suivi de la hauteur de neige', () => {
  it('sans mesure, part de la référence et suit le modèle', () => {
    const depths = trackDepth(hours, snow, observed);
    expect(at(depths, '2026-12-19T08:00')).toBe(80);
    expect(at(depths, '2026-12-16T08:00')).toBe(80);
    expect(at(depths, '2026-12-19T23:00')).toBeGreaterThan(84);
    expect(trackDepth(hours, snow, undefined)[0]).toBeNull();
  });

  it('suit les variations réellement mesurées pour le passé', () => {
    // Le poste a perdu 20 cm en trois jours (redoux que le modèle ignore ici),
    // puis s'arrête à 5 h le 19 : 60 cm, contre 80 cm trois jours plus tôt.
    const measured: MeasuredDepth[] = hours.slice(0, 78).map((hour, index) => ({
      time: hour.time,
      cm: Math.round(80 - (20 * index) / 77),
    }));
    const depths = trackDepth(hours, snow, observed, measured);
    // Référence 80 cm aujourd'hui pour 60 cm au poste : variations × 1,33.
    expect(at(depths, '2026-12-19T08:00')).toBe(80);
    expect(at(depths, '2026-12-16T00:00')).toBe(107);
    // Après la dernière mesure, c'est le modèle qui prolonge.
    expect(at(depths, '2026-12-19T23:00')).toBeGreaterThan(84);
  });

  it('ignore une série trop courte pour être fiable', () => {
    const measured = [{ time: '2026-12-19T05:00', cm: 10 }];
    expect(trackDepth(hours, snow, observed, measured)).toEqual(
      trackDepth(hours, snow, observed),
    );
  });
});
