import { Resource } from 'sst';
import { runCollect } from './run';
import { createS3Storage } from './s3Storage';
import { readEvent } from './event';

/**
 * Déclenchée par le planificateur, ou à la main avec des identifiants AWS
 * (`pnpm collect:prod`). Aucune URL publique ne permet de lancer une
 * collecte ou un calcul.
 */
export const main = async (event?: unknown): Promise<void> => {
  const options = readEvent(event);
  // Clé de l'API Météo-France (bulletins d'avalanche) : un secret SST.
  process.env.METEOFRANCE_API_KEY ??= Resource.MeteoFranceApiKey.value;
  const result = await runCollect({
    storage: createS3Storage(Resource.Data.name),
    ...options,
  });
  console.log(JSON.stringify(result));
  const failures = Object.entries(result.failed);
  if (failures.length > 0) {
    throw new Error(
      `Sources en échec : ${failures.map(([id, message]) => `${id} (${message})`).join(', ')}`,
    );
  }
};
