import { describe, expect, it } from 'vitest';
import { STATIONS_BY_ID, type Station } from '../stations';
import { addDays } from '../time';
import type { ObservedHour, SeasonBand, WeatherPostSeries } from '../types';
import {
  extendSeason,
  seasonEvents,
  seasonIsCurrent,
  seasonOf,
  seasonsAt,
} from './season';

const station: Station = {
  ...(STATIONS_BY_ID['chamrousse'] as Station),
  practices: ['nordic'],
  nordicAlt: 1700,
  weatherPosts: [{ id: 'p', dept: '38' }],
};

const post = (
  days: { date: string; hour: (hour: number) => Omit<ObservedHour, 'time'> }[],
): WeatherPostSeries => ({
  id: 'p',
  name: 'POSTE',
  altM: 1700,
  hours: days.flatMap(({ date, hour }) =>
    Array.from({ length: 24 }, (_, index) => ({
      time: `${date}T${String(index).padStart(2, '0')}:00`,
      ...hour(index),
    })),
  ),
});
const extend = (posts: WeatherPostSeries[], from: string, to: string) =>
  extendSeason({ station, season: '2026-2027', posts, from, to });

describe('saisons', () => {
  it('commencent en octobre, la plus récente en tête', () => {
    expect(seasonOf('2026-09-30')).toBe('2025-2026');
    expect(seasonOf('2026-10-01')).toBe('2026-2027');
    expect(seasonsAt('2026-12-27')).toEqual(['2026-2027', '2025-2026']);
  });
});

describe('extendSeason', () => {
  it('sépare neige et pluie selon la température', () => {
    const wet = (tempC: number) => () => ({
      tempC,
      humidityPct: 95,
      precipMm: 1,
    });
    const { bands } = extend(
      [
        post([
          { date: '2026-10-01', hour: wet(-5) },
          { date: '2026-10-02', hour: wet(6) },
        ]),
      ],
      '2026-10-01',
      '2026-10-02',
    );
    const [cold, mild] = bands.nordic!.snowCm;
    expect(cold).toBeGreaterThan(20);
    expect(mild).toBe(0);
    expect(bands.nordic!.rainMm).toEqual([0, 24]);
  });

  it('compte la hausse au sol un jour de neige, pas la neige soufflée', () => {
    const rise = (precipMm: number) => (hour: number) => ({
      tempC: -5,
      humidityPct: 90,
      precipMm: hour === 3 ? precipMm : 0,
      snowDepthCm: 50 + hour,
    });
    const { bands, depths } = extend(
      [
        post([
          { date: '2026-10-01', hour: rise(1) },
          { date: '2026-10-02', hour: rise(0) },
        ]),
      ],
      '2026-10-01',
      '2026-10-02',
    );
    expect(bands.nordic!.snowCm).toEqual([21, 0]);
    expect(depths[0]!.cm).toEqual([73, 73]);
  });

  it('dit inconnue une journée à peine mesurée', () => {
    const { bands } = extend(
      [
        post([
          {
            date: '2026-10-01',
            hour: (hour) => (hour < 6 ? { tempC: 1, precipMm: 0 } : {}),
          },
        ]),
      ],
      '2026-10-01',
      '2026-10-01',
    );
    expect(bands.nordic!.tMinC).toEqual([null]);
    expect(bands.nordic!.snowCm).toEqual([null]);
  });

  it('garde les jours publiés, et une mesure qu’une relecture a perdue', () => {
    const day = (tempC: number) => () => ({ tempC, precipMm: 0 });
    const stored = extend(
      [
        post([
          { date: '2026-10-01', hour: day(1) },
          { date: '2026-10-02', hour: day(2) },
        ]),
      ],
      '2026-10-01',
      '2026-10-02',
    );
    const next = extendSeason({
      station,
      season: '2026-2027',
      posts: [post([{ date: '2026-10-03', hour: day(3) }])],
      from: '2026-10-02',
      to: '2026-10-03',
      stored,
    });
    expect(next.bands.nordic!.tMaxC).toEqual([1, 2, 3]);
    expect(next.through).toBe('2026-10-03');
    expect(seasonIsCurrent(station, next)).toBe(true);
    expect(seasonIsCurrent({ ...station, nordicAlt: 1500 }, next)).toBe(false);
  });

  it('refuse de laisser un trou', () => {
    expect(() => extend([], '2026-10-05', '2026-10-06')).toThrow();
  });
});

describe('seasonEvents', () => {
  const START = '2026-10-01';
  const band = (
    days: { snow?: number; rain?: number; min?: number }[],
  ): SeasonBand => ({
    altM: 1700,
    tMinC: days.map((day) => day.min ?? -5),
    tMaxC: days.map((day) => (day.min ?? -5) + 5),
    snowCm: days.map((day) => day.snow ?? 0),
    rainMm: days.map((day) => day.rain ?? 0),
    gustKmh: days.map(() => 10),
  });

  it('raconte première neige, pluie, redoux puis reneige', () => {
    const events = seasonEvents(
      START,
      band([
        { rain: 30, min: 5 },
        { snow: 25 },
        {},
        {},
        { rain: 15, min: 2 },
        { min: 3 },
        { min: 4 },
        { snow: 30 },
      ]),
    );
    expect(events.map(({ kind, from }) => [kind, from])).toEqual([
      ['first', addDays(START, 1)],
      ['rain', addDays(START, 4)],
      ['thaw', addDays(START, 4)],
      ['snow', addDays(START, 7)],
    ]);
    expect(events.at(-1)).toMatchObject({ value: 30, renewal: true });
  });

  it('signale une longue période sèche, mais pas des jours sans mesure', () => {
    const dry = band([{ snow: 25 }, ...Array.from({ length: 15 }, () => ({}))]);
    expect(seasonEvents(START, dry).at(-1)).toMatchObject({
      kind: 'dry',
      value: 15,
    });
    const unknown = { ...dry, snowCm: [25, ...Array(15).fill(null)] };
    expect(seasonEvents(START, unknown)).toHaveLength(1);
  });

  it('ne dit rien sans neige', () => {
    expect(seasonEvents(START, band([{ rain: 20 }]))).toEqual([]);
  });
});

describe('postes de repli', () => {
  const day = (date: string, hour: Omit<ObservedHour, 'time'>) => ({
    date,
    hour: () => hour,
  });
  const far = (
    id: string,
    altM: number,
    hours: WeatherPostSeries,
  ): WeatherPostSeries => ({
    ...hours,
    id,
    name: id,
    altM,
    lat: station.coords.lat + 0.1,
    lon: station.coords.lon,
  });
  const withFallback: Station = {
    ...station,
    seasonPosts: [
      { id: 'neige', dept: '38', reads: ['depth', 'precip'] },
      { id: 'vent', dept: '38', reads: ['gust'] },
      { id: 'sommet', dept: '38', reads: ['gust'] },
    ],
  };
  const dates = ['2026-10-01', '2026-10-02'];
  const posts = [
    // Le poste voisin n'a pas de pluviomètre le second jour.
    post([
      day(dates[0]!, { tempC: 5, humidityPct: 95, precipMm: 1 }),
      day(dates[1]!, { tempC: 5, humidityPct: 95 }),
    ]),
    far(
      'neige',
      1600,
      post(
        dates.map((date) =>
          day(date, { tempC: -20, precipMm: 2, gustKmh: 99, snowDepthCm: 40 }),
        ),
      ),
    ),
    far('vent', 2300, post(dates.map((date) => day(date, { gustKmh: 50 })))),
    far('sommet', 2900, post(dates.map((date) => day(date, { gustKmh: 90 })))),
  ];
  const season = extendSeason({
    station: withFallback,
    season: '2026-2027',
    posts,
    from: dates[0]!,
    to: dates[1]!,
  });
  const band = season.bands.nordic!;

  it('ne comblent que les jours et les mesures qui manquent', () => {
    expect(band.rainMm).toEqual([24, 48]);
    expect(band.tMinC).toEqual([5, 5]);
    expect(season.depths).toEqual([
      { id: 'neige', name: 'neige', altM: 1600, km: 11, cm: [40, 40] },
    ]);
  });

  it('écartent les rafales d’une altitude trop différente', () => {
    expect(band.gustKmh).toEqual([50, 50]);
    expect(band.gustFrom).toMatchObject({ id: 'vent', altM: 2300, km: 11 });
    const summitOnly = extendSeason({
      station: withFallback,
      season: '2026-2027',
      posts: posts.filter(({ id }) => id !== 'vent'),
      from: dates[0]!,
      to: dates[1]!,
    });
    expect(summitOnly.bands.nordic!.gustKmh).toEqual([null, null]);
    expect(summitOnly.bands.nordic!.gustFrom).toBeUndefined();
  });

  it('rendent périmée une saison publiée sans eux', () => {
    expect(seasonIsCurrent(withFallback, season)).toBe(true);
    expect(seasonIsCurrent(station, season)).toBe(false);
  });
});
