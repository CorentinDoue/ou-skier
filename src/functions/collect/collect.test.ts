import { STATIONS_BY_ID } from '@ski-planner/shared';
import { describe, expect, it } from 'vitest';
import { runCollect } from './run';
import { isDue, slotKey } from './schedule';
import { KEYS, type Storage } from './storage';

const SLOTS = [5, 11, 17, 21];
// En décembre, Paris est à UTC+1.
const paris = (date: string, hour: number, minute = 0): Date =>
  new Date(
    `${date}T${String(hour - 1).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00Z`,
  );

describe('créneaux de rafraîchissement', () => {
  it('rattache un instant au dernier créneau passé', () => {
    expect(slotKey(SLOTS, paris('2026-12-19', 12))).toBe('2026-12-19T11');
    expect(slotKey(SLOTS, paris('2026-12-19', 3))).toBe('2026-12-18T21');
  });

  it('ne relit pas une source déjà lue dans le créneau en cours', () => {
    const last = paris('2026-12-19', 11, 10).toISOString();
    expect(isDue(SLOTS, paris('2026-12-19', 12, 10), last)).toBe(false);
    expect(isDue(SLOTS, paris('2026-12-19', 16, 10), last)).toBe(false);
    expect(isDue(SLOTS, paris('2026-12-19', 17, 10), last)).toBe(true);
  });

  it('lit une source jamais lue, et une source quotidienne une fois par jour', () => {
    expect(isDue([17], paris('2026-12-19', 9), undefined)).toBe(true);
    const last = paris('2026-12-19', 17, 10).toISOString();
    expect(isDue([17], paris('2026-12-20', 16, 10), last)).toBe(false);
    expect(isDue([17], paris('2026-12-20', 17, 10), last)).toBe(true);
  });
});

const memoryStorage = (): Storage & { files: Map<string, string> } => {
  const files = new Map<string, string>();
  return {
    files,
    get: async (key) => files.get(key),
    put: async (key, body) => {
      files.set(key, body);
    },
  };
};

const fakeOpenMeteo = (calls: { count: number }): typeof fetch =>
  (async (input: string | URL | Request) => {
    calls.count += 1;
    const points = new URL(String(input)).searchParams
      .get('latitude')!
      .split(',').length;
    const time = Array.from({ length: 5 * 24 }, (_, index) => {
      const day = String(17 + Math.floor(index / 24)).padStart(2, '0');
      return `2026-12-${day}T${String(index % 24).padStart(2, '0')}:00`;
    });
    const series = (value: number): number[] => time.map(() => value);
    const location = {
      elevation: 1800,
      hourly: {
        time,
        temperature_2m: series(-4),
        precipitation: series(0),
        snow_depth: series(0.8),
        freezing_level_height: series(1200),
        cloud_cover: series(10),
        wind_speed_10m: series(10),
        wind_gusts_10m: series(20),
        sunshine_duration: series(3600),
      },
    };
    const body = points === 1 ? location : Array(points).fill(location);
    return new Response(JSON.stringify(body));
  }) as typeof fetch;

describe('runCollect', () => {
  const stations = [STATIONS_BY_ID['chamrousse']!];

  it('publie les prévisions puis ne refait rien avant le créneau suivant', async () => {
    const storage = memoryStorage();
    const calls = { count: 0 };
    const fetchImpl = fakeOpenMeteo(calls);

    const first = await runCollect({
      storage,
      stations,
      fetchImpl,
      now: paris('2026-12-19', 11, 10),
    });
    expect(first.refreshed).toEqual(['open-meteo']);
    expect(first.published).toBe(true);
    const forecast = JSON.parse(storage.files.get(KEYS.forecast)!);
    expect(forecast.today).toBe('2026-12-19');
    expect(forecast.stations[0].days[0].practices.piste.score).toBeGreaterThan(
      80,
    );

    const second = await runCollect({
      storage,
      stations,
      fetchImpl,
      now: paris('2026-12-19', 12, 10),
    });
    expect(second.skipped).toEqual(['open-meteo']);
    expect(second.published).toBe(false);
    expect(calls.count).toBe(1);

    const third = await runCollect({
      storage,
      stations,
      fetchImpl,
      now: paris('2026-12-19', 17, 10),
    });
    expect(third.refreshed).toEqual(['open-meteo']);
    expect(calls.count).toBe(2);
  });

  it('relit tout de suite quand une station est ajoutée', async () => {
    const storage = memoryStorage();
    const calls = { count: 0 };
    const fetchImpl = fakeOpenMeteo(calls);
    const now = paris('2026-12-19', 11, 10);
    await runCollect({ storage, stations, fetchImpl, now });
    const more = [...stations, STATIONS_BY_ID['bessans']!];
    const result = await runCollect({
      storage,
      stations: more,
      fetchImpl,
      now,
    });
    expect(result.refreshed).toEqual(['open-meteo']);
    expect(JSON.parse(storage.files.get(KEYS.forecast)!).stations).toHaveLength(
      2,
    );
  });

  it('garde les dernières prévisions quand la source échoue', async () => {
    const storage = memoryStorage();
    const failing = (async () =>
      new Response('boom', { status: 500 })) as typeof fetch;
    const result = await runCollect({
      storage,
      stations,
      fetchImpl: failing,
      now: paris('2026-12-19', 11, 10),
    });
    expect(result.failed['open-meteo']).toContain('500');
    expect(result.published).toBe(false);
    expect(storage.files.has(KEYS.forecast)).toBe(false);
  });
});
