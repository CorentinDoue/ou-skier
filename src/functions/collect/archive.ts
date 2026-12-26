import { parisParts, type ArchivedVersion } from '@ou-skier/shared';
import { ARCHIVE_DAYS, KEYS, type Storage } from './storage';

/** Nom de la version, à l'heure de Paris : `2026-12-25T17-10`. */
export const versionId = (instant: Date): string => {
  const { date, hour } = parisParts(instant);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date}T${pad(hour)}-${pad(instant.getUTCMinutes())}`;
};

/**
 * Garde une copie des fichiers publiés, pour revoir plus tard ce que le site
 * affichait. La liste n'est mise à jour qu'une fois tous les fichiers écrits :
 * elle ne propose jamais une version incomplète.
 */
export const archivePublication = async (args: {
  storage: Storage;
  now: Date;
  /** Contenu publié, par clé `data/…` */
  files: Record<string, string>;
}): Promise<void> => {
  const { storage, now, files } = args;
  const id = versionId(now);
  await Promise.all(
    Object.entries(files).map(([key, body]) =>
      storage.put(KEYS.archived(id, key), body, {
        // Une version archivée ne change plus.
        cacheControl: `public, max-age=${ARCHIVE_DAYS * 86_400}`,
      }),
    ),
  );
  const known = JSON.parse(
    (await storage.get(KEYS.archiveIndex)) ?? '[]',
  ) as ArchivedVersion[];
  const oldest = now.getTime() - ARCHIVE_DAYS * 86_400_000;
  const versions = [
    { id, generatedAt: now.toISOString() },
    ...known.filter(
      (version) =>
        version.id !== id && Date.parse(version.generatedAt) > oldest,
    ),
  ].sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
  await storage.put(KEYS.archiveIndex, JSON.stringify(versions), {
    cacheControl: 'public, max-age=300',
  });
};
