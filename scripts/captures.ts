/**
 * Captures d'écran des pages du site construit, dans `.captures/`. Lancé par
 * `pnpm captures` et, sur chaque PR, par `.github/workflows/captures.yml`.
 * `pnpm captures carte stations` ne prend que ces pages.
 *
 * Les données sont celles de `frontend/public/data` au moment du build
 * (`pnpm data:prod` ou `pnpm collect:local`).
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import * as path from 'node:path';
import { addDays, parisDate } from '@ou-skier/shared';
import {
  chromium,
  type Browser,
  type BrowserContextOptions,
} from 'playwright-core';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, '.captures');
const PORT = 4173;
const SITE = `http://localhost:${PORT}`;

/** Une page à capturer. Ajouter ici chaque nouvel écran du site. */
interface Shot {
  name: string;
  path: string;
  /** Aussi en largeur d'ordinateur ; téléphone seul par défaut. */
  desktop?: boolean;
}

const tomorrow = addDays(parisDate(new Date()), 1);
const SHOTS: Shot[] = [
  { name: 'accueil', path: '/', desktop: true },
  { name: 'classement', path: `/jour/${tomorrow}` },
  { name: 'carte', path: '/carte', desktop: true },
  { name: 'stations', path: '/stations' },
  { name: 'station-maintenant', path: '/station/chamrousse', desktop: true },
  { name: 'station-avenir', path: '/station/chamrousse?v=avenir' },
  { name: 'station-evolution', path: '/station/chamrousse?v=evolution' },
];

const DEVICES: Record<'mobile' | 'desktop', BrowserContextOptions> = {
  mobile: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 },
};

/** Hauteur gardée : les longues listes se répètent au-delà. */
const MAX_HEIGHT = 2600;

/** Chromium des sessions cloud de Claude Code ; ailleurs, Chrome installé. */
const CLOUD_CHROMIUM = '/opt/pw-browsers/chromium';

const launch = (): Promise<Browser> =>
  chromium.launch({
    ...(existsSync(CLOUD_CHROMIUM)
      ? { executablePath: CLOUD_CHROMIUM }
      : { channel: 'chrome' }),
    // Fond de carte OpenStreetMap, à travers le proxy des sessions cloud.
    ...(process.env.HTTPS_PROXY
      ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } }
      : {}),
  });

const waitForSite = async (): Promise<void> => {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      if ((await fetch(SITE)).ok) return;
    } catch {
      // Le serveur démarre.
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Le site ne répond pas sur ${SITE}`);
};

/** Capture une page ; renvoie les problèmes vus au passage. */
const capture = async (
  browser: Browser,
  shot: Shot,
  device: 'mobile' | 'desktop',
): Promise<string[]> => {
  const label = `${shot.name}-${device}`;
  const problems: string[] = [];
  const context = await browser.newContext({
    ...DEVICES[device],
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  });
  try {
    const page = await context.newPage();
    page.on('pageerror', (error) =>
      problems.push(`${label} : ${error.message}`),
    );
    await page.goto(`${SITE}${shot.path}`, { waitUntil: 'load' });
    // Réseau calme, sans l'exiger : une tuile de carte lente ne bloque rien.
    await page
      .waitForLoadState('networkidle', { timeout: 15_000 })
      .catch(() => undefined);
    await page.evaluate('document.fonts.ready');
    // Message d'erreur de chargement (`LoadError`) à la place du contenu.
    for (const text of await page
      .locator('[role="alert"].alert-error')
      .allInnerTexts()) {
      problems.push(`${label} : ${text.replace(/\s+/g, ' ')}`);
    }
    // Écran agrandi jusqu'au bas de la page : la barre de navigation, fixée en
    // bas, ne recouvre pas le contenu comme elle le ferait avec `fullPage`.
    const height = await page.evaluate<number>(
      'document.documentElement.scrollHeight',
    );
    const width = DEVICES[device].viewport?.width ?? 0;
    await page.setViewportSize({ width, height: Math.min(height, MAX_HEIGHT) });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(outDir, `${label}.png`) });
  } finally {
    await context.close();
  }
  return problems;
};

const wanted = process.argv.slice(2);
const unknown = wanted.filter(
  (name) => !SHOTS.some((shot) => shot.name === name),
);
if (unknown.length > 0) {
  throw new Error(
    `Page inconnue : ${unknown.join(', ')}. Pages : ${SHOTS.map((shot) => shot.name).join(', ')}`,
  );
}
const shots = SHOTS.filter(
  (shot) => wanted.length === 0 || wanted.includes(shot.name),
);

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
const server = spawn(
  path.join(root, 'frontend/node_modules/.bin/vite'),
  ['preview', '--port', String(PORT), '--strictPort'],
  { cwd: path.join(root, 'frontend'), stdio: ['ignore', 'ignore', 'inherit'] },
);
try {
  await waitForSite();
  const browser = await launch();
  try {
    const problems = (
      await Promise.all(
        shots.flatMap((shot) => [
          capture(browser, shot, 'mobile'),
          ...(shot.desktop ? [capture(browser, shot, 'desktop')] : []),
        ]),
      )
    ).flat();
    for (const problem of problems) console.error(problem);
    if (problems.length > 0) process.exitCode = 1;
  } finally {
    await browser.close();
  }
} finally {
  server.kill();
}
console.log(`Captures dans ${outDir}`);
