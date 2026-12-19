/**
 * Lance la collecte en local, sans AWS : écrit `frontend/public/data/forecast.json`
 * (servi par Vite) et garde l'état et les lectures brutes dans `.local-data/`.
 * `--force` relit les sources même si leur créneau n'est pas arrivé.
 */
import * as path from 'node:path';
import { createFsStorage } from '@functions/collect/fsStorage';
import { runCollect } from '@functions/collect/run';

const root = path.resolve(import.meta.dirname, '..');
const result = await runCollect({
  storage: createFsStorage({
    publicDir: path.join(root, 'frontend/public'),
    privateDir: path.join(root, '.local-data'),
  }),
  force: process.argv.includes('--force'),
});
console.log(JSON.stringify(result, null, 2));
if (Object.keys(result.failed).length > 0) process.exit(1);
