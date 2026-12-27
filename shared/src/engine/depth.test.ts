import { describe, expect, it } from 'vitest';
import type { HourlyInput } from '../types';
import { dropDepthSpikes, trackDepth, type MeasuredDepth } from './depth';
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

describe('tri des hauteurs aberrantes', () => {
  const series = (...cms: number[]): MeasuredDepth[] =>
    cms.map((cm, index) => ({ time: hours[index]!.time, cm }));
  const values = (measured: MeasuredDepth[]): number[] =>
    dropDepthSpikes(measured).map((item) => item.cm);

  it('garde stable la hauteur malgré le pic vu à Chamrousse', () => {
    // 83, 136 puis 86 cm affichés le 20 décembre vers 14 h.
    const measured = series(
      ...Array.from({ length: 78 }, (_, index) =>
        index < 60 ? 83 : index === 60 ? 136 : 86,
      ),
    );
    const reference = { cm: 86, date: '2026-12-19' };
    const spiky = trackDepth(hours, snow, reference, measured);
    const clean = trackDepth(hours, snow, reference, dropDepthSpikes(measured));
    expect(spiky[60]).toBe(136);
    expect(clean[60]).toBe(83);
    expect(Math.max(...(clean.slice(0, 78) as number[]))).toBe(86);
  });

  it('montre une forte hausse tant qu’elle n’est pas redescendue', () => {
    const steady = Array.from({ length: 70 }, () => 80);
    const rising = series(...steady, 105, 130);
    expect(dropDepthSpikes(rising)).toEqual(rising);
    // La redescente mesurée ensuite trahit l'erreur.
    expect(values(series(...steady, 105, 130, 81))).toEqual([...steady, 81]);
  });

  it('met de côté une dernière mesure qui tombe à zéro', () => {
    const steady = Array.from({ length: 77 }, () => 80);
    expect(dropDepthSpikes(series(...steady, 0))).toEqual(series(...steady));
  });

  it('écarte une première mesure fausse et un pic de plusieurs heures', () => {
    expect(values(series(140, 80, 80, 81, 81, 81))).toEqual([
      80, 80, 81, 81, 81,
    ]);
    expect(values(series(80, 80, 80, 130, 131, 129, 82, 82))).toEqual([
      80, 80, 80, 82, 82,
    ]);
  });

  it('garde une vraie grosse chute de neige', () => {
    // Relevé des Aiguilles Rouges, 11 février 2026 de 13 h à 23 h UTC.
    const storm = series(88, 94, 88, 113, 130, 129, 125, 121, 124, 141, 148);
    expect(dropDepthSpikes(storm)).toEqual(storm);
    // Même en toute fin de série, une chute continue de 10 cm par heure.
    const falling = series(50, 50, 50, 60, 70, 80, 90, 100);
    expect(dropDepthSpikes(falling)).toEqual(falling);
  });

  it('accepte un écart plus grand après une longue absence de mesure', () => {
    const daily = [0, 24, 48].map((index, day) => ({
      time: hours[index]!.time,
      cm: 60 + day * 50,
    }));
    expect(dropDepthSpikes(daily)).toEqual(daily);
  });
});
