/**
 * Fabrique des versions passées dans `frontend/public/data/archive`, pour
 * essayer « Revoir les prévisions passées » en local. Les notes sont refaites à
 * partir des dernières lectures de `pnpm collect:local`, l'horloge reculée :
 * elles servent à essayer l'interface, pas à juger les prévisions. Ne lit
 * aucune source et ne touche pas aux prévisions du présent.
 */
import { readFile, rm } from 'node:fs/promises';
import * as path from 'node:path';
import { createFsStorage } from '@functions/collect/fsStorage';
import { runCollect } from '@functions/collect/run';
import type { Storage } from '@functions/collect/storage';
import { addDays, parisDate, parisParts } from '@ou-skier/shared';

/** Open-Meteo donne dix jours passés ; l'évolution en montre cinq. */
const DAYS = 5;
const HOURS = [5, 6, 8, 9, 11, 17, 21];

const root = path.resolve(import.meta.dirname, '..');
const publicDir = path.join(root, 'frontend/public');
const privateDir = path.join(root, '.local-data');
const files = createFsStorage({ publicDir, privateDir });
/** Seule l'archive est écrite. */
const storage: Storage = {
  get: files.get,
  put: async (key, body) => {
    if (key.startsWith('data/archive/')) await files.put(key, body);
  },
};

const latest = await readFile(
  path.join(privateDir, 'latest/open-meteo.json'),
  'utf8',
).catch(() => {
  throw new Error('Aucune lecture locale : lancer pnpm collect:local d’abord.');
});
const readAt = new Date(
  (JSON.parse(latest) as { fetchedAt: string }).fetchedAt,
);

/** Instant d'une heure de Paris, à la dixième minute comme en production. */
const instantAt = (date: string, hour: number): Date => {
  const guess = new Date(`${date}T${String(hour).padStart(2, '0')}:10:00Z`);
  const shift = parisParts(guess).hour - hour;
  return new Date(guess.getTime() - ((shift + 24) % 24) * 3_600_000);
};

await rm(path.join(publicDir, 'data/archive'), {
  recursive: true,
  force: true,
});
let count = 0;
for (let ago = DAYS - 1; ago >= 0; ago -= 1) {
  for (const hour of HOURS) {
    const now = instantAt(addDays(parisDate(readAt), -ago), hour);
    if (now > readAt) continue;
    const { published } = await runCollect({
      storage,
      now,
      republish: true,
      fetchImpl: () => Promise.reject(new Error('aucune lecture en démo')),
      pause: () => Promise.resolve(),
    });
    if (published) count += 1;
  }
}
console.log(
  `${count} versions de démonstration, jusqu'au ${parisDate(readAt)}`,
);
