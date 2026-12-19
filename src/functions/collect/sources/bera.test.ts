import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import {
  applyBulletinWeather,
  bulletinDepthAt,
  bulletinRiskOn,
  simulateSnowpack,
  type HourlyInput,
} from '@ski-planner/shared';
import { describe, expect, it } from 'vitest';
import { parseBera } from './bera';

// Exemple officiel publié par Météo-France (Belledonne, 26 octobre 2023).
const SAMPLE = readFileSync(
  path.join(import.meta.dirname, 'fixtures/bra-belledonne.xml'),
  'utf8',
);

const hour = (time: string, overrides: Partial<HourlyInput>): HourlyInput => ({
  time,
  tempC: 2,
  wetBulbC: -1,
  precipMm: 0,
  windKmh: 5,
  gustKmh: 10,
  cloudPct: 100,
  cloudLowPct: 100,
  sunshineS: 0,
  swRadWm2: 0,
  freezingLevelM: 2000,
  ...overrides,
});

describe('bulletin d’avalanche Météo-France', () => {
  const bulletin = parseBera(SAMPLE);

  it('lit le risque par altitude et celui du lendemain', () => {
    expect(bulletin).toMatchObject({
      massifId: 8,
      massif: 'Belledonne',
      validDate: '2023-10-27',
      risk: { low: 2, high: 3, splitAltM: 2100, max: 3 },
      nextDay: { date: '2023-10-28', max: 2 },
    });
    expect(bulletinRiskOn(bulletin, '2023-10-27', 1800)).toBe(2);
    expect(bulletinRiskOn(bulletin, '2023-10-27', 2300)).toBe(3);
    expect(bulletinRiskOn(bulletin, '2023-10-28', 2300)).toBe(2);
    expect(bulletinRiskOn(bulletin, '2023-10-30', 2300)).toBeUndefined();
  });

  it('lit l’enneigement, la neige fraîche et la qualité de la neige', () => {
    expect(bulletin.snowLine).toEqual({ northM: 1600, southM: 1800 });
    expect(bulletin.depths).toEqual([
      { altM: 1500, northCm: 0, southCm: 0 },
      { altM: 2000, northCm: 20, southCm: 10 },
      { altM: 2500, northCm: 40, southCm: 15 },
    ]);
    expect(bulletin.freshAltM).toBe(1800);
    expect(bulletin.fresh.at(-1)).toEqual({
      date: '2023-10-27',
      minCm: 5,
      maxCm: 10,
    });
    expect(bulletin.quality).toContain('qualité de la neige');
    // Entre 2 000 m (17 cm, nord pondéré) et 2 500 m (32 cm).
    expect(bulletinDepthAt(bulletin, 2250)).toBe(24);
  });

  it('retrace la limite pluie-neige de la semaine écoulée et la prévision', () => {
    expect(bulletin.weather[0]).toMatchObject({
      time: '2023-10-20T06:00',
      iso0M: 3600,
      rainSnowLimitM: 3300,
    });
    expect(bulletin.weather.at(-1)).toMatchObject({
      time: '2023-10-28T00:00',
      rainSnowLimitM: 1500,
    });
    // « -1 » : pas de précipitations, donc pas de limite.
    expect(
      bulletin.weather.find((step) => step.time === '2023-10-22T12:00')
        ?.rainSnowLimitM,
    ).toBeUndefined();
  });

  it('fait pleuvoir sous la limite du prévisionniste même si le modèle voit de la neige', () => {
    // 27 octobre à midi : limite pluie-neige à 2 600 m.
    const modelled = [10, 11, 12, 13].map((h) =>
      hour(`2023-10-27T${h}:00`, { precipMm: 2 }),
    );
    const low = simulateSnowpack(
      applyBulletinWeather(modelled, bulletin, 2100),
    );
    const high = simulateSnowpack(
      applyBulletinWeather(modelled, bulletin, 2800),
    );
    const untouched = simulateSnowpack(modelled);
    expect(untouched.at(-1)!.rainMm).toBe(0);
    expect(low.at(-1)!.rainMm).toBe(2);
    expect(low.at(-1)!.powderCm).toBe(0);
    expect(high.at(-1)!.rainMm).toBe(0);
    // 200 m au-dessus de la limite : neige, mais humide, pas de la poudreuse.
    expect(high.at(-1)!.snowCm).toBeGreaterThan(0);
    expect(high.at(-1)!.powderCm).toBe(0);
  });

  it('ne touche pas aux heures hors du bulletin', () => {
    const later = [hour('2023-11-05T12:00', { precipMm: 2 })];
    expect(applyBulletinWeather(later, bulletin, 2100)).toEqual(later);
  });

  it('situe la tranche par rapport à la mer de nuages annoncée', () => {
    const sea = {
      ...bulletin,
      weather: [{ time: '2023-10-27T12:00', seaOfCloudsM: 1500 }],
    };
    const at = (altM: number) =>
      applyBulletinWeather([hour('2023-10-27T12:00', {})], sea, altM)[0]!
        .cloudLayer;
    expect(at(1800)).toBe('above');
    expect(at(1300)).toBe('in');
    expect(at(900)).toBe('below');
  });
});
