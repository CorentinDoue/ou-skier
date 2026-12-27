import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { runnerImport, type Plugin } from 'vite';

/** Décrit ici : ce fichier est vérifié sans les types du navigateur. */
interface Pages {
  staticFiles: (shell: string) => Promise<Record<string, string>>;
}

/** Écrit les pages de `pages.tsx` à côté de `index.html`, une fois le build fini. */
export const staticPages = (): Plugin => {
  let outDir = '';
  return {
    name: 'ou-skier:pages-statiques',
    apply: 'build',
    configResolved: (config) => {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    // Avant le service worker, qui calcule l'empreinte d'`index.html`.
    closeBundle: {
      order: 'pre',
      sequential: true,
      handler: async () => {
        const { module } = await runnerImport<Pages>(
          path.resolve(import.meta.dirname, 'pages.tsx'),
          { configFile: false, esbuild: { jsx: 'automatic' } },
        );
        const shell = await readFile(path.join(outDir, 'index.html'), 'utf8');
        await Promise.all(
          Object.entries(await module.staticFiles(shell)).map(
            async ([name, body]) => {
              const file = path.join(outDir, name);
              await mkdir(path.dirname(file), { recursive: true });
              await writeFile(file, body);
            },
          ),
        );
      },
    },
  };
};
