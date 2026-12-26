import { describe, expect, it } from 'vitest';
import {
  dataPath,
  parseReplay,
  versionColumn,
  versionDays,
  versionLabel,
} from './replay';

const version = {
  id: '2026-12-25T17-10',
  generatedAt: '2026-12-25T16:10:00.000Z',
};

describe('version revue', () => {
  it('ignore une valeur absente ou invalide', () => {
    expect(parseReplay(null)).toBeUndefined();
    expect(parseReplay('{')).toBeUndefined();
    expect(parseReplay('{"id":"../x","generatedAt":"2026"}')).toBeUndefined();
    expect(
      parseReplay(JSON.stringify({ ...version, generatedAt: 'hier' })),
    ).toBeUndefined();
    expect(parseReplay(JSON.stringify(version))).toEqual(version);
  });

  it('lit les fichiers du présent, ou ceux de la version', () => {
    expect(dataPath('forecast.json')).toBe('/data/forecast.json');
    expect(dataPath('stations/bessans.json', version)).toBe(
      '/data/archive/2026-12-25T17-10/stations/bessans.json',
    );
  });

  it('se nomme à l’heure de Paris', () => {
    expect(versionLabel(version)).toBe('ven. 25 déc. à 17\u00a0h\u00a010');
  });

  const at = (generatedAt: string) => ({ id: generatedAt, generatedAt });

  it('se range par jour de Paris, dans l’ordre du temps', () => {
    const days = versionDays([
      at('2026-12-25T23:10:00Z'),
      at('2026-12-25T16:42:00Z'),
      at('2026-12-25T16:10:00Z'),
      at('2026-12-25T04:10:00Z'),
    ]);
    expect(days.map(({ date }) => date)).toEqual(['2026-12-25', '2026-12-26']);
    // Les minutes ne départagent que deux versions de la même heure.
    expect(days[0]?.versions.map(({ label }) => label)).toEqual([
      '5\u00a0h',
      '17\u00a0h\u00a010',
      '17\u00a0h\u00a042',
    ]);
  });

  it('garde la colonne de son heure habituelle, même en retard', () => {
    expect(versionColumn(at('2026-12-25T04:10:00Z'))).toBe(0);
    expect(versionColumn(at('2026-12-25T16:10:00Z'))).toBe(5);
    expect(versionColumn(at('2026-12-25T18:10:00Z'))).toBe(5);
    expect(versionColumn(at('2026-12-25T01:10:00Z'))).toBe(0);
  });
});
