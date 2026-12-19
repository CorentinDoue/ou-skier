import { Resource } from 'sst';
import { runCollect } from './run';
import { createS3Storage } from './s3Storage';

/**
 * Déclenché uniquement par le planificateur : aucune URL publique ne permet
 * de lancer une collecte ou un calcul.
 */
export const main = async (): Promise<void> => {
  const result = await runCollect({
    storage: createS3Storage(Resource.Data.name),
  });
  console.log(JSON.stringify(result));
  const failures = Object.entries(result.failed);
  if (failures.length > 0) {
    throw new Error(
      `Sources en échec : ${failures.map(([id, message]) => `${id} (${message})`).join(', ')}`,
    );
  }
};
