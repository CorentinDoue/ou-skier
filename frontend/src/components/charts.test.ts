import { describe, expect, it } from 'vitest';
import {
  axisNumber,
  chartSummary,
  niceStep,
  onHourlyAxis,
  segmentsOf,
  stepColor,
} from './charts';
import { stripSummary } from './WeatherStrip';

describe('graphiques', () => {
  it('coupe une ligne là où il manque des valeurs', () => {
    expect(segmentsOf([1, 2, null, null, 5, null, 7, 8])).toEqual([
      [
        { index: 0, value: 1 },
        { index: 1, value: 2 },
      ],
      [{ index: 4, value: 5 }],
      [
        { index: 6, value: 7 },
        { index: 7, value: 8 },
      ],
    ]);
    expect(segmentsOf([null, null])).toEqual([]);
  });

  it('choisit un pas de graduation rond, sans traits serrés', () => {
    // 1 300 m d'écart : de 500 en 500 m, plus de 200 en 200 m.
    expect(niceStep(1300)).toBe(500);
    expect(niceStep(16)).toBe(5);
    expect(niceStep(60)).toBe(20);
  });

  it('écrit les graduations comme le reste du site', () => {
    expect(axisNumber(0.2)).toBe('0,2');
    expect(axisNumber(-15)).toBe('−15');
    // Une altitude tient dans la marge : pas d'espace des milliers.
    expect(axisNumber(2500)).toBe('2500');
    // −0,6 + 3 × 0,2 finit juste sous zéro.
    expect(axisNumber(-0.6 + 0.2 + 0.2 + 0.2)).toBe('0');
  });

  it('place des valeurs de six heures sur l’axe horaire', () => {
    const values = onHourlyAxis('2026-12-19T00:00', 20, [
      { time: '2026-12-19T00:00', value: 1200 },
      { time: '2026-12-19T06:00', value: 1800 },
      // Sec de 12 h à 12 h : pas de valeur, la ligne s'interrompt.
      { time: '2026-12-19T12:00', value: undefined },
      { time: '2026-12-19T18:00', value: 1500 },
    ]);
    expect(values[0]).toBe(1200);
    expect(values[3]).toBe(1500);
    expect(values[6]).toBe(1800);
    expect(values.slice(7, 18).every((value) => value === null)).toBe(true);
    expect(values[18]).toBe(1500);
  });

  it('colore une valeur selon son palier', () => {
    const steps = [
      { from: -Infinity, color: 'vert' },
      { from: 0, color: 'rouge' },
    ];
    expect(stepColor(steps, -3)).toBe('vert');
    expect(stepColor(steps, 0)).toBe('rouge');
  });
});

describe('résumés des graphiques', () => {
  const line = (label: string, values: (number | null)[]) => ({
    label,
    values,
    kind: 'line' as const,
  });

  it('donne l’étendue d’une courbe, sans les valeurs absentes', () => {
    expect(
      chartSummary('Température', '°C', [line('Température', [-9.5, null, 3])]),
    ).toBe('Température, en °C : de −9,5 à 3.');
  });

  it('nomme chaque courbe quand il y en a plusieurs', () => {
    expect(
      chartSummary('Vent', 'km/h', [
        line('Moyen', [5, 20]),
        line('Iso 0 °C', [0]),
        line('Rafales', [12, 64]),
        line('Absente', [null]),
      ]),
    ).toBe(
      'Vent, en km/h : moyen de 5 à 20, iso 0 °C 0 tout du long, rafales de 12 à 64.',
    );
  });

  it('donne le maximum pour des barres, ou dit qu’il n’y a rien', () => {
    const bars = (values: number[]) => [
      { label: 'Neige', values, kind: 'bar' as const },
    ];
    expect(chartSummary('Neige', 'cm', bars([0, 1.2]), 'Pas de neige')).toBe(
      'Neige, en cm : jusqu’à 1,2.',
    );
    expect(chartSummary('Neige', 'cm', bars([0, 0]), 'Pas de neige')).toBe(
      'Pas de neige.',
    );
    expect(chartSummary('Neige', 'cm', [line('Neige', [null])])).toBe(
      'Neige : pas de donnée sur la période.',
    );
  });

  it('résume le bandeau météo', () => {
    expect(
      stripSummary(
        [
          { snowCm: 4.4, rainMm: 0 },
          { snowCm: 3, rainMm: 1.2 },
        ],
        ['sun', 'cloud', 'cloud'],
      ),
    ).toBe(
      'Météo : 7 cm de neige et 1 mm de pluie sur la période, ciel le plus fréquent : couvert.',
    );
  });

  it('ne compte pas la nuit dans le ciel le plus fréquent', () => {
    const dry = [{ snowCm: 0, rainMm: 0 }];
    expect(stripSummary(dry, ['night', 'night', 'night', 'sun'])).toMatch(
      /ciel le plus fréquent : soleil\.$/,
    );
    expect(stripSummary(dry, ['night'])).toBe(
      'Météo : 0 cm de neige et 0 mm de pluie sur la période.',
    );
  });
});
