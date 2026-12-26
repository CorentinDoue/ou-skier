import { describe, expect, it } from 'vitest';
import { dataPath, parseReplay, versionLabel } from './replay';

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
    expect(versionLabel(version)).toBe(
      'vendredi 25 décembre à 17\u00a0h\u00a010',
    );
  });
});
