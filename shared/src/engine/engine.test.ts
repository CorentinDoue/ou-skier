import { describe, expect, it } from 'vitest';
import { STATIONS_BY_ID } from '../stations';
import type { BandDay, HourlyInput } from '../types';
import { buildBandDays } from './daily';
import { scorePractice } from './score';
import { simulateSnowpack } from './snowpack';

const pad = (value: number): string => String(value).padStart(2, '0');

/** Construit des heures contiguës à partir du 1er décembre. */
const makeHours = (
  days: number,
  at: (day: number, hour: number) => Partial<HourlyInput>,
): HourlyInput[] =>
  Array.from({ length: days * 24 }, (_, index) => {
    const day = Math.floor(index / 24);
    const hour = index % 24;
    return {
      time: `2026-12-${pad(day + 1)}T${pad(hour)}:00`,
      tempC: -5,
      precipMm: 0,
      windKmh: 10,
      gustKmh: 20,
      cloudPct: 0,
      sunshineS: 3600,
      snowDepthM: 1,
      freezingLevelM: 1000,
      ...at(day, hour),
    };
  });

describe('simulateSnowpack', () => {
  it('accumule de la poudreuse par temps froid et la tasse ensuite', () => {
    const hours = makeHours(3, (day) => (day === 0 ? { precipMm: 1 } : {}));
    const states = simulateSnowpack(hours);
    const afterSnow = states[23]!;
    const twoDaysLater = states[71]!;
    expect(afterSnow.powderCm).toBeGreaterThan(18);
    expect(twoDaysLater.powderCm).toBeLessThan(afterSnow.powderCm);
    expect(twoDaysLater.powderCm).toBeGreaterThan(8);
    expect(twoDaysLater.crust).toBe(false);
  });

  it('la pluie détruit la poudreuse, puis le froid regèle la surface', () => {
    const hours = makeHours(3, (day, hour) => {
      if (day === 0) return { precipMm: 1 };
      if (day === 1 && hour < 6) return { precipMm: 2, tempC: 4 };
      return {};
    });
    const states = simulateSnowpack(hours);
    expect(states[24 + 5]!.powderCm).toBe(0);
    expect(states[24 + 5]!.wet).toBe(true);
    expect(states[47]!.wet).toBe(false);
    expect(states[47]!.crust).toBe(true);
  });

  it('une nouvelle chute froide recouvre la croûte', () => {
    const hours = makeHours(3, (day, hour) => {
      if (day === 0) return { tempC: 5 };
      if (day === 2 && hour < 8) return { precipMm: 1 };
      return {};
    });
    const states = simulateSnowpack(hours);
    expect(states[47]!.crust).toBe(true);
    expect(states[71]!.crust).toBe(false);
    expect(states[71]!.powderCm).toBeGreaterThan(5);
  });

  it('le vent fort travaille la neige fraîche', () => {
    const hours = makeHours(2, (day, hour) => {
      if (day === 0) return { precipMm: 1 };
      return hour < 6 ? { gustKmh: 80 } : {};
    });
    expect(simulateSnowpack(hours)[47]!.windAffected).toBe(true);
  });
});

describe('buildBandDays', () => {
  it('qualifie la surface de chaque journée', () => {
    const hours = makeHours(4, (day, hour) => {
      if (day === 0) return { precipMm: 1 };
      if (day === 2 && hour >= 8 && hour < 17) return { precipMm: 2, tempC: 4 };
      return {};
    });
    const days = buildBandDays(1800, hours, '2026-12-02');
    expect(Object.keys(days)).toEqual([
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ]);
    expect(days['2026-12-02']!.surface).toBe('powder');
    expect(days['2026-12-02']!.snow24hCm).toBeGreaterThan(15);
    expect(days['2026-12-03']!.surface).toBe('rain');
    expect(days['2026-12-04']!.surface).toBe('hard');
  });
});

describe('scorePractice', () => {
  const band = (overrides: Partial<BandDay>): BandDay => ({
    altM: 2000,
    surface: 'packed',
    powderCm: 0,
    windAffected: false,
    snow24hCm: 0,
    snow72hCm: 0,
    snowDayCm: 0,
    rainDayMm: 0,
    precipDayMm: 0,
    tMinNightC: -8,
    tMaxDayC: -2,
    tMeanDayC: -4,
    gustMaxKmh: 15,
    windMeanKmh: 8,
    sunFrac: 1,
    modelSnowDepthCm: 120,
    freezingLevelM: 1200,
    ...overrides,
  });
  const station = STATIONS_BY_ID['chamrousse']!;
  const score = (
    practice: 'nordic' | 'piste' | 'powder',
    overrides: Partial<BandDay>,
    date = '2026-12-20',
  ) => {
    const day = band(overrides);
    return scorePractice({
      practice,
      station,
      date,
      bands: { low: day, high: day, nordic: day },
    })!;
  };

  it('par beau temps sur neige froide tassée : piste et nordique, pas poudreuse', () => {
    expect(score('piste', {}).score).toBeGreaterThan(85);
    expect(score('nordic', {}).score).toBeGreaterThan(85);
    expect(score('powder', {}).score).toBeLessThan(20);
  });

  it('après une grosse chute au soleil : la poudreuse passe devant', () => {
    const fresh = { surface: 'powder', powderCm: 35 } as const;
    expect(score('powder', fresh).score).toBeGreaterThan(90);
    expect(score('powder', fresh).score).toBeGreaterThan(
      score('nordic', fresh).score,
    );
  });

  it('la pluie plafonne toutes les pratiques', () => {
    const rain = { surface: 'rain', rainDayMm: 6, precipDayMm: 6 } as const;
    for (const practice of ['nordic', 'piste', 'powder'] as const) {
      expect(score(practice, rain).score).toBeLessThanOrEqual(25);
    }
  });

  it('la tempête ferme l’alpin mais pas le nordique', () => {
    const storm = { gustMaxKmh: 100 };
    expect(score('piste', storm).score).toBeLessThanOrEqual(20);
    expect(score('nordic', storm).score).toBeGreaterThan(50);
  });

  it('avant l’ouverture, l’alpin est à zéro mais pas le nordique', () => {
    expect(score('piste', {}, '2026-12-01').score).toBe(0);
    expect(score('nordic', {}, '2026-12-01').score).toBeGreaterThan(85);
  });

  it('ignore une pratique que la station ne propose pas', () => {
    const day = band({});
    expect(
      scorePractice({
        practice: 'piste',
        station: STATIONS_BY_ID['bessans']!,
        date: '2026-12-20',
        bands: { nordic: day },
      }),
    ).toBeUndefined();
  });
});
