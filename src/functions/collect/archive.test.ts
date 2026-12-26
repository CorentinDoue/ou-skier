import type { ArchivedVersion } from '@ou-skier/shared';
import { describe, expect, it } from 'vitest';
import { archivePublication, versionId } from './archive';
import { KEYS, type Storage } from './storage';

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

const publish = (storage: Storage, at: string, body = '{}'): Promise<void> =>
  archivePublication({
    storage,
    now: new Date(at),
    files: { [KEYS.forecast]: body, [KEYS.station('bessans')]: body },
  });
const versions = (storage: { files: Map<string, string> }) =>
  JSON.parse(storage.files.get(KEYS.archiveIndex)!) as ArchivedVersion[];

describe('archive des publications', () => {
  it('nomme la version à l’heure de Paris', () => {
    expect(versionId(new Date('2026-12-25T23:10:00Z'))).toBe(
      '2026-12-26T00-10',
    );
    expect(versionId(new Date('2026-07-01T03:05:00Z'))).toBe(
      '2026-07-01T05-05',
    );
  });

  it('garde chaque publication à l’identique, avec la même arborescence', async () => {
    const storage = memoryStorage();
    await publish(storage, '2026-12-25T04:10:00Z', '"matin"');
    await publish(storage, '2026-12-25T16:10:00Z', '"soir"');
    expect(
      storage.files.get('data/archive/2026-12-25T05-10/forecast.json'),
    ).toBe('"matin"');
    expect(
      storage.files.get('data/archive/2026-12-25T17-10/stations/bessans.json'),
    ).toBe('"soir"');
    expect(versions(storage).map(({ id }) => id)).toEqual([
      '2026-12-25T17-10',
      '2026-12-25T05-10',
    ]);
  });

  it('ne propose plus une version que S3 a pu effacer', async () => {
    const storage = memoryStorage();
    await publish(storage, '2026-12-01T04:10:00Z');
    await publish(storage, '2026-12-02T04:10:00Z');
    await publish(storage, '2026-12-15T16:10:00Z');
    expect(versions(storage).map(({ id }) => id)).toEqual([
      '2026-12-15T17-10',
      '2026-12-02T05-10',
    ]);
  });

  it('remplace une version publiée dans la même minute', async () => {
    const storage = memoryStorage();
    await publish(storage, '2026-12-25T04:10:00Z');
    await publish(storage, '2026-12-25T04:10:30Z');
    expect(versions(storage)).toEqual([
      { id: '2026-12-25T05-10', generatedAt: '2026-12-25T04:10:30.000Z' },
    ]);
  });
});
