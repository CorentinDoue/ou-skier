import { describe, expect, it } from 'vitest';
import { STATIONS } from '../stations';
import { SKY_KINDS, type BandDay, type SnowPoint } from '../types';
import { skyFromCode, skyOf } from './sky';
import {
  MAP_GRID,
  MAP_WINDOWS,
  buildSnowMap,
  estimateDepth,
  gridPoints,
  gridWindow,
  type HourlyCell,
} from './snowMap';

const point = (
  altM: number,
  depthCm: number,
  lat = 45.1,
  lon = 5.9,
): SnowPoint => ({
  name: `poste ${altM}`,
  lat,
  lon,
  altM,
  depthCm,
  time: '2026-12-19T08:00',
  kind: 'post',
});

describe('hauteur de neige estimée', () => {
  // 20 cm à 1 400 m, 100 cm à 2 200 m : 10 cm de plus tous les 100 m.
  const points = [point(1400, 20), point(1800, 60), point(2200, 100)];

  it('interpole selon l’altitude entre les mesures voisines', () => {
    expect(estimateDepth(points, { lat: 45.1, lon: 5.9 }, 2000)).toBe(80);
    expect(estimateDepth(points, { lat: 45.1, lon: 5.9 }, 1000)).toBe(0);
  });

  it('n’extrapole pas indéfiniment au-dessus du plus haut poste', () => {
    expect(estimateDepth(points, { lat: 45.1, lon: 5.9 }, 3500)).toBe(130);
  });

  it('donne plus de poids aux mesures proches', () => {
    const snowy = [1400, 1800, 2200].map((alt) =>
      point(alt, (alt - 1000) / 5, 45.9, 6.9),
    );
    const all = [...points, ...snowy];
    const near = estimateDepth(all, { lat: 45.1, lon: 5.9 }, 2000) as number;
    const far = estimateDepth(all, { lat: 45.9, lon: 6.9 }, 2000) as number;
    expect(near).toBeLessThan(100);
    expect(far).toBeGreaterThan(180);
  });

  it('s’abstient sans mesures étagées en altitude', () => {
    expect(estimateDepth([point(1800, 60)], { lat: 45, lon: 6 }, 1800)).toBe(
      undefined,
    );
    const flat = [point(1800, 60), point(1810, 50), point(1820, 70)];
    expect(estimateDepth(flat, { lat: 45.1, lon: 5.9 }, 2500)).toBe(undefined);
  });
});

describe('pictogramme du ciel', () => {
  const band = (overrides: Partial<BandDay>): BandDay =>
    ({
      rainDayMm: 0,
      precipDayMm: 0,
      snowDayCm: 0,
      sunFrac: 0.9,
      ...overrides,
    }) as BandDay;

  it('la pluie et la neige priment sur la lumière', () => {
    expect(skyOf(band({ rainDayMm: 4, precipDayMm: 4 }))).toBe('rain');
    expect(skyOf(band({ snowDayCm: 8, precipDayMm: 6, sunFrac: 0.1 }))).toBe(
      'snow',
    );
  });

  it('situe la journée par rapport aux nuages quand le profil est connu', () => {
    expect(skyOf(band({ sunFrac: 0, cloudLayer: 'in' }))).toBe('fog');
    expect(skyOf(band({ sunFrac: 0.2, cloudLayer: 'above' }))).toBe('above');
    expect(skyOf(band({ sunFrac: 0.1, cloudLayer: 'below' }))).toBe('cloud');
  });

  it('distingue soleil, éclaircies et ciel couvert', () => {
    expect(skyOf(band({}))).toBe('sun');
    expect(skyOf(band({ sunFrac: 0.4 }))).toBe('partly');
    expect(skyFromCode(3, 0.1)).toBe('cloud');
    expect(skyFromCode(73, 0.5)).toBe('snow');
    expect(skyFromCode(61, 0)).toBe('rain');
  });
});

describe('carte', () => {
  it('cumule la neige fraîche sur trois jours et ne garde que les jours à venir', () => {
    const cells = gridPoints(MAP_GRID).length;
    const fill = (value: number): number[] => Array(cells).fill(value);
    const map = buildSnowMap({
      grid: MAP_GRID,
      weather: {
        elevM: fill(2000),
        days: [
          ['2026-12-17', 10],
          ['2026-12-18', 0],
          ['2026-12-19', 5],
          ['2026-12-20', 20],
        ].map(([date, snow]) => ({
          date: date as string,
          snowfallCm: fill(snow as number),
          weatherCode: fill(3),
          sunFrac: fill(0.8),
        })),
      },
      points: [point(1400, 20), point(1800, 60), point(2200, 100)],
      today: '2026-12-19',
      now: new Date('2026-12-19T10:00:00Z'),
    });
    // 81 × 52 mailles, dont seules celles de montagne sont calculées.
    expect(cells).toBe(2967);
    expect(gridPoints(MAP_GRID)).toHaveLength(2967);
    // Chaque station du catalogue tombe dans une maille calculée.
    for (const station of STATIONS) {
      const row = Math.round(
        (station.coords.lat - MAP_GRID.lat0) / MAP_GRID.dLat,
      );
      const col = Math.round(
        (station.coords.lon - MAP_GRID.lon0) / MAP_GRID.dLon,
      );
      expect(MAP_GRID.mask?.[row]?.[col], station.id).toBe('1');
    }
    expect(map.days.map((day) => [day.date, day.freshCm[0]])).toEqual([
      ['2026-12-19', 15],
      ['2026-12-20', 25],
    ]);
    // Maille proche des mesures, à 2 000 m.
    const near = gridPoints(MAP_GRID).findIndex(
      (cell) =>
        Math.abs(cell.lat - 45.1) < 0.03 && Math.abs(cell.lon - 5.9) < 0.04,
    );
    expect(map.depthCm[near]).toBe(80);
  });
});

describe('carte par créneau', () => {
  const cells = gridPoints(MAP_GRID).length;
  const fill = (value: number): number[] => Array(cells).fill(value);
  /** 30 cm entre 0 h et 6 h, soleil de 8 h à 14 h, puis averse éventuelle. */
  const hourly = (date: string, afternoonSnow: boolean): HourlyCell => {
    const hours = Array.from({ length: 24 }, (_, hour) => hour);
    const shower = (hour: number): boolean =>
      afternoonSnow && hour >= 14 && hour < 17;
    return {
      time: hours.map((hour) => `${date}T${String(hour).padStart(2, '0')}:00`),
      snowCm: hours.map((hour) => (hour < 6 ? 5 : shower(hour) ? 1.5 : 0)),
      rainMm: hours.map(() => 0),
      precipMm: hours.map((hour) => (hour < 6 ? 4 : shower(hour) ? 1 : 0)),
      sunshineS: hours.map((hour) => (hour >= 8 && hour < 14 ? 3600 : 0)),
    };
  };
  /** Fenêtres d'une maille, recopiées sur toute la grille. */
  const windowsOf = (cell: HourlyCell, date: string) =>
    MAP_WINDOWS.map((window) => {
      const result = gridWindow([cell], date, window);
      if (!result) throw new Error('fenêtre manquante');
      return {
        window,
        snowCm: fill(result.snowCm[0] ?? 0),
        rainMm: fill(result.rainMm[0] ?? 0),
        precipMm: fill(result.precipMm[0] ?? 0),
        sunFrac: fill(result.sunFrac[0] ?? 0),
      };
    });
  const mapOf = (afternoonSnow: boolean) =>
    buildSnowMap({
      grid: MAP_GRID,
      weather: {
        elevM: fill(1600),
        days: ['2026-12-20', '2026-12-23'].map((date) => ({
          date,
          snowfallCm: fill(30),
          // Code journalier « neige » : il retient la chute de la nuit.
          weatherCode: fill(73),
          sunFrac: fill(0.6),
          windows: windowsOf(hourly(date, afternoonSnow), date),
        })),
      },
      points: [],
      today: '2026-12-19',
      now: new Date('2026-12-19T10:00:00Z'),
    });
  const sky = (indexes: number[] | undefined): string | undefined =>
    SKY_KINDS[indexes?.[0] ?? -1];

  it('cumule les heures de la fenêtre seulement', () => {
    const cell = hourly('2026-12-20', true);
    const [skiDay, morning, , afternoon] = MAP_WINDOWS.map((window) =>
      gridWindow([cell], '2026-12-20', window),
    );
    expect(skiDay?.snowCm).toEqual([4.5]);
    expect(morning?.snowCm).toEqual([0]);
    expect(morning?.sunFrac).toEqual([1]);
    expect(afternoon?.snowCm).toEqual([4.5]);
    expect(gridWindow([cell], '2026-12-21', [8, 11])).toBeUndefined();
  });

  it('ne colore pas en neige une journée de soleil après une chute nocturne', () => {
    const [sunday] = mapOf(false).days;
    expect(sky(sunday?.sky)).toBe('partly');
    expect(sunday?.slots?.map((slot) => sky(slot.sky))).toEqual([
      'sun',
      'sun',
      'cloud',
    ]);
    // Le cumul de trois jours garde la chute de la nuit.
    expect(sunday?.freshCm[0]).toBe(30);
  });

  it('détaille les trois créneaux des trois premiers jours', () => {
    const [sunday, later] = mapOf(true).days;
    expect(sunday?.slots?.map((slot) => slot.window)).toEqual([
      [8, 11],
      [11, 14],
      [14, 17],
    ]);
    expect(sunday?.slots?.map((slot) => sky(slot.sky))).toEqual([
      'sun',
      'sun',
      'snow',
    ]);
    expect(sunday?.slots?.map((slot) => slot.snowCm[0])).toEqual([0, 0, 5]);
    expect(later?.slots).toBeUndefined();
  });
});
