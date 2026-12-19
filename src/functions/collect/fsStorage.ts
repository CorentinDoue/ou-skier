import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import type { Storage } from './storage';

/**
 * Stockage sur disque pour le développement local. `publicDir` reçoit les
 * clés `data/…` (servies par Vite), le reste va dans `privateDir`.
 */
export const createFsStorage = (dirs: {
  publicDir: string;
  privateDir: string;
}): Storage => {
  const resolve = (key: string): string =>
    path.join(key.startsWith('data/') ? dirs.publicDir : dirs.privateDir, key);
  return {
    get: async (key) => {
      try {
        return await readFile(resolve(key), 'utf8');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT')
          return undefined;
        throw error;
      }
    },
    put: async (key, body) => {
      const file = resolve(key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, body);
    },
  };
};
