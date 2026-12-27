import { gzipSync } from 'node:zlib';
import {
  STATIONS_BY_ID,
  addDays,
  type Station,
  type StationSeason,
  type WeatherPostSeries,
} from '@ou-skier/shared';
import { describe, expect, it } from 'vitest';
import { completeSeasons } from './seasons';
import { KEYS, type Storage } from './storage';

const station: Station = {
  ...(STATIONS_BY_ID['chamrousse'] as Station),
  weatherPosts: [{ id: '38567002', dept: '38' }],
};
const hoursOf = (from: string, to: string): string[] => {
  const times: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1))
    for (let hour = 0; hour < 24; hour += 1)
      times.push(`${date}T${String(hour).padStart(2, '0')}:00`);
  return times;
};

/** Fichier complet de Météo-France : −4 °C partout, sur la période donnée. */
const csv = (from: string, to: string): string =>
  [
    'NUM_POSTE;NOM_USUEL;LAT;LON;ALTI;AAAAMMJJHH;RR1;FF;FXI;T;U;NEIGETOT',
    ...hoursOf(from, to).map(
      (time) =>
        `38567002;CHAMROUSSE;45.1;5.8;1730;${time.slice(0, 13).replace(/[-T]/g, '')};0;1;2;-4;80;20`,
    ),
  ].join('\n');

/** Relevés du matin : −9 °C, pour les distinguer du fichier complet. */
const morning = (today: string): Record<string, WeatherPostSeries[]> => ({
  [station.id]: [
    {
      id: '38567002',
      name: 'CHAMROUSSE',
      altM: 1730,
      hours: hoursOf(addDays(today, -11), addDays(today, -1)).map((time) => ({
        time,
        tempC: -9,
        precipMm: 0,
      })),
    },
  ],
});

const setup = () => {
  const files = new Map<string, string>();
  const urls: string[] = [];
  const storage: Storage = {
    get: async (key) => files.get(key),
    put: async (key, body) => void files.set(key, body),
  };
  const run = (today: string) =>
    completeSeasons({
      storage,
      now: new Date(`${today}T07:10:00Z`),
      stations: [station],
      posts: morning(today),
      fetchImpl: (async (input: string | URL | Request) => {
        const url = String(input);
        urls.push(url);
        const older = url.includes('previous');
        return new Response(
          gzipSync(
            older
              ? csv('2025-09-29', '2025-12-31')
              : csv(
                  today < '2027' ? '2025-09-29' : '2026-01-01',
                  addDays(today, -1),
                ),
          ),
        );
      }) as typeof fetch,
    });
  const read = (season: string): StationSeason =>
    JSON.parse(files.get(KEYS.season(season, station.id))!) as StationSeason;
  return { files, urls, run, read };
};

describe('completeSeasons', () => {
  it('reconstitue les deux saisons d’une seule lecture, puis ne fait que compléter', async () => {
    const { files, urls, run, read } = setup();
    expect(await run('2026-12-20')).toEqual({ extended: 0, rebuilt: 2 });
    expect(urls).toHaveLength(1);
    expect(read('2025-2026').through).toBe('2026-05-31');
    const past = files.get(KEYS.season('2025-2026', station.id));
    const before = read('2026-2027').bands.high!.tMinC;

    expect(await run('2026-12-21')).toEqual({ extended: 1, rebuilt: 0 });
    // Rien n'est relu, la saison finie n'est pas touchée.
    expect(urls).toHaveLength(1);
    expect(files.get(KEYS.season('2025-2026', station.id))).toBe(past);
    const after = read('2026-2027');
    expect(after.through).toBe('2026-12-20');
    const { tMinC } = after.bands.high!;
    // Un jour de plus ; seuls les trois derniers viennent du matin.
    expect(tMinC).toHaveLength(before.length + 1);
    expect(tMinC.slice(0, -3)).toEqual(before.slice(0, -2));
    expect(new Set(tMinC.slice(-3)).size).toBe(1);
    expect(tMinC.at(-1)).not.toBe(before.at(-1));
  });

  it('rattrape quelques jours manqués, et relit tout au-delà de onze', async () => {
    const { urls, run, read } = setup();
    await run('2026-12-01');
    expect(await run('2026-12-09')).toMatchObject({ extended: 1 });
    expect(urls).toHaveLength(1);
    expect(await run('2026-12-26')).toMatchObject({ rebuilt: 1 });
    expect(urls).toHaveLength(2);
    expect(read('2026-2027').bands.high!.tMinC).not.toContain(null);
  });

  it('va chercher le début d’une saison dans le fichier des années d’avant', async () => {
    const { urls, run, read } = setup();
    await run('2027-01-10');
    expect(urls.map((url) => url.split('/').at(-1))).toEqual([
      'H_38_previous-2020-2025.csv.gz',
      'H_38_latest-2026-2027.csv.gz',
    ]);
    expect(read('2025-2026').bands.high!.tMinC).not.toContain(null);
  });
});
