/**
 * Captures d'écran pour une PR. Qui fait la PR choisit les écrans utiles à la
 * relecture, dans un scénario ; ce script s'occupe du reste (site, tailles
 * d'écran, langue, heure de Paris) pour que toutes les captures se ressemblent.
 *
 * 1. Mettre des données : `pnpm data:prod` ou `pnpm collect:local`.
 * 2. Écrire le scénario dans `.captures/` (non commité), par exemple
 *    `.captures/scenario.ts` :
 *
 *      import type { Shot } from '../scripts/captures';
 *
 *      export default [
 *        { name: 'planning', path: '/planning' },
 *        {
 *          name: 'ajout',
 *          path: '/station/chamrousse',
 *          devices: ['mobile', 'desktop'],
 *          prepare: (page) =>
 *            page.getByRole('button', { name: 'Ajouter au planning' }).click(),
 *        },
 *      ] satisfies Shot[];
 *
 * 3. `pnpm captures .captures/scenario.ts` construit le site et écrit les
 *    images dans `.captures/images/`. Avec `--avant`, le même scénario est joué
 *    sur le site en ligne, pour montrer l'avant et l'après.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  chromium,
  type Browser,
  type BrowserContextOptions,
  type Page,
} from 'playwright-core';

type Device = 'mobile' | 'desktop';

/** Un écran à montrer. */
export interface Shot {
  /** Nom du fichier : lettres minuscules, chiffres et tirets. */
  name: string;
  /** Adresse dans le site, paramètres compris. */
  path: string;
  /** Téléphone seul par défaut. */
  devices?: Device[];
  /** Amène la page dans l'état à montrer : clic, saisie, défilement… */
  prepare?: (page: Page) => Promise<unknown>;
  /** Toute la hauteur de la page, plutôt que ce que montre l'écran. */
  fullPage?: boolean;
}

const root = path.resolve(import.meta.dirname, '..');
const frontend = path.join(root, 'frontend');
const outDir = path.join(root, '.captures/images');
const PORT = 4173;
const LOCAL = `http://localhost:${PORT}`;
const PROD = 'https://ou-skier.fr';

const DEVICES: Record<
  Device,
  BrowserContextOptions & { viewport: { width: number; height: number } }
> = {
  mobile: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 },
};

/** Hauteur gardée avec `fullPage` : les longues listes se répètent au-delà. */
const MAX_HEIGHT = 2600;

/** Chromium des sessions cloud de Claude Code ; ailleurs, Chrome installé. */
const CLOUD_CHROMIUM = '/opt/pw-browsers/chromium';

const launch = (): Promise<Browser> =>
  chromium.launch({
    ...(existsSync(CLOUD_CHROMIUM)
      ? { executablePath: CLOUD_CHROMIUM }
      : { channel: 'chrome' }),
    // Fond de carte et site en ligne, à travers le proxy des sessions cloud.
    ...(process.env.HTTPS_PROXY
      ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } }
      : {}),
  });

const waitForSite = async (): Promise<void> => {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      if ((await fetch(LOCAL)).ok) return;
    } catch {
      // Le serveur démarre.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Le site ne répond pas sur ${LOCAL}`);
};

/** Capture un écran ; renvoie les problèmes vus au passage. */
const capture = async (
  browser: Browser,
  site: string,
  shot: Shot,
  device: Device,
  suffix: string,
): Promise<string[]> => {
  const label = `${shot.name}-${device}${suffix}`;
  const problems: string[] = [];
  const context = await browser.newContext({
    ...DEVICES[device],
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  context.setDefaultTimeout(15_000);
  try {
    const page = await context.newPage();
    page.on('pageerror', (error) =>
      problems.push(`${label} : ${error.message}`),
    );
    // Réseau calme, sans l'exiger : une tuile de carte lente ne bloque rien.
    const settle = (): Promise<void> =>
      page
        .waitForLoadState('networkidle', { timeout: 15_000 })
        .catch(() => undefined);
    await page.goto(`${site}${shot.path}`, { waitUntil: 'load' });
    await settle();
    await page.evaluate('document.fonts.ready');
    await shot.prepare?.(page);
    if (shot.fullPage) {
      // Écran agrandi plutôt que l'option `fullPage` de Playwright : la barre
      // de navigation, fixée en bas, y recouvrirait le contenu.
      const height = await page.evaluate<number>(
        'document.documentElement.scrollHeight',
      );
      await page.setViewportSize({
        width: DEVICES[device].viewport.width,
        height: Math.min(height, MAX_HEIGHT),
      });
    }
    await settle();
    await page.waitForTimeout(500);
    // Message d'erreur de chargement (`LoadError`) à la place du contenu.
    for (const text of await page
      .locator('[role="alert"].alert-error')
      .allInnerTexts()) {
      problems.push(`${label} : ${text.replace(/\s+/g, ' ')}`);
    }
    const file = path.join(outDir, `${label}.png`);
    await page.screenshot({ path: file });
    console.log(path.relative(root, file));
  } catch (error) {
    problems.push(`${label} : ${String(error)}`);
  } finally {
    await context.close();
  }
  return problems;
};

const run = async (): Promise<void> => {
  const args = process.argv.slice(2);
  const before = args.includes('--avant');
  const file = args.find((arg) => !arg.startsWith('--'));
  if (!file) {
    throw new Error(
      'Donner un scénario : pnpm captures .captures/scenario.ts (voir scripts/captures.ts)',
    );
  }
  const { default: shots } = (await import(
    pathToFileURL(path.resolve(file)).href
  )) as { default: Shot[] };

  await mkdir(outDir, { recursive: true });
  let server: ReturnType<typeof spawn> | undefined;
  if (!before) {
    if (!existsSync(path.join(frontend, 'public/data/forecast.json'))) {
      throw new Error('Pas de prévisions : lancer d’abord `pnpm data:prod`');
    }
    const vite = path.join(frontend, 'node_modules/.bin/vite');
    const build = spawnSync(vite, ['build', '--logLevel', 'warn'], {
      cwd: frontend,
      stdio: 'inherit',
    });
    if (build.status !== 0) throw new Error('Le build a échoué');
    server = spawn(vite, ['preview', '--port', String(PORT), '--strictPort'], {
      cwd: frontend,
      stdio: ['ignore', 'ignore', 'inherit'],
    });
  }
  try {
    if (server) await waitForSite();
    const browser = await launch();
    try {
      const problems: string[] = [];
      for (const shot of shots) {
        const results = await Promise.all(
          (shot.devices ?? ['mobile']).map((device) =>
            capture(
              browser,
              before ? PROD : LOCAL,
              shot,
              device,
              before ? '-avant' : '',
            ),
          ),
        );
        problems.push(...results.flat());
      }
      for (const problem of problems) console.error(problem);
      if (problems.length > 0) process.exitCode = 1;
    } finally {
      await browser.close();
    }
  } finally {
    server?.kill();
  }
};

await run();
