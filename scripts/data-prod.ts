/**
 * Copie les prévisions publiées par le site dans `frontend/public/data`, pour
 * voir l'interface en local avec de vraies données sans relire les sources
 * (le quota d'Open-Meteo est réservé à la prod). Lecture seule, sans clé.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import * as http from 'node:http';
import * as path from 'node:path';
import { enabledStations, parisDate, seasonsAt } from '@ou-skier/shared';

// Sessions cloud : le `fetch` de Node ignore HTTPS_PROXY sans cet appel. Sans
// effet ailleurs.
http.setGlobalProxyFromEnv?.();

const SITE = 'https://ou-skier.fr';
const publicDir = path.resolve(import.meta.dirname, '../frontend/public');

const copy = async (key: string): Promise<void> => {
  const response = await fetch(`${SITE}/${key}`);
  // Une adresse inconnue peut renvoyer la page du site : on exige du JSON.
  const type = response.headers.get('content-type') ?? '';
  if (!response.ok || !type.includes('json')) {
    throw new Error(`${key} : réponse ${response.status} (${type})`);
  }
  const file = path.join(publicDir, key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, await response.text());
};

await Promise.all([copy('data/forecast.json'), copy('data/map.json')]);

// Une station ajoutée par la branche n'est pas encore publiée : signalée,
// sans bloquer les autres.
const stations = enabledStations();
const results = await Promise.allSettled(
  stations.map((station) => copy(`data/stations/${station.id}.json`)),
);
const missing = results.flatMap((result) =>
  result.status === 'rejected' ? [String(result.reason)] : [],
);
for (const reason of missing) console.warn(reason);
if (missing.length === stations.length) process.exit(1);

// Historiques de saison : absents tant que la prod ne les a pas publiés.
const seasons = await Promise.allSettled(
  seasonsAt(parisDate(new Date())).flatMap((season) =>
    stations.map((station) =>
      copy(`data/seasons/${season}/${station.id}.json`),
    ),
  ),
);
const copied = seasons.filter((result) => result.status === 'fulfilled').length;
console.log(`${copied} historiques de saison copiés sur ${seasons.length}`);
console.log(`${stations.length - missing.length} fiches copiées de ${SITE}`);
