/**
 * Lance la collecte en local, sans AWS : écrit `frontend/public/data/forecast.json`
 * (servi par Vite) et garde l'état et les lectures brutes dans `.local-data/`.
 * `--force` relit toutes les sources même si leur créneau n'est pas arrivé,
 * `--force skipass,bera` seulement celles-là ; `--republish` recalcule avec
 * les dernières lectures sans rien relire.
 */
import * as http from 'node:http';
import * as path from 'node:path';
import { createFsStorage } from '@functions/collect/fsStorage';
import { runCollect } from '@functions/collect/run';

// Sessions cloud : le `fetch` de Node ignore HTTPS_PROXY sans cet appel. Sans
// effet ailleurs.
http.setGlobalProxyFromEnv?.();

const root = path.resolve(import.meta.dirname, '..');

// Clés d'API locales : fichier `.env` à la racine (voir `.env.example`).
try {
  process.loadEnvFile(path.join(root, '.env'));
} catch {
  // Pas de fichier `.env` : les sources à clé sont simplement ignorées.
}
const forceAt = process.argv.indexOf('--force');
const forceValue = process.argv[forceAt + 1];
const force =
  forceAt < 0
    ? false
    : !forceValue || forceValue.startsWith('--') || forceValue === 'all'
      ? true
      : forceValue.split(',');
const result = await runCollect({
  storage: createFsStorage({
    publicDir: path.join(root, 'frontend/public'),
    privateDir: path.join(root, '.local-data'),
  }),
  force,
  republish: process.argv.includes('--republish'),
});
console.log(JSON.stringify(result, null, 2));
if (Object.keys(result.failed).length > 0) process.exit(1);
