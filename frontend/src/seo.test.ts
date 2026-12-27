import {
  MASSIFS,
  STATIONS_BY_ID,
  enabledStations,
  massifStations,
} from '@ou-skier/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { staticFiles } from '../seo/pages';
import { listedPaths, pageMeta } from './seo';

const shell = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

describe('référencement', () => {
  it('donne un titre et une description propres à chaque page listée', () => {
    const metas = listedPaths().map(pageMeta);
    expect(new Set(metas.map(({ title }) => title)).size).toBe(metas.length);
    expect(new Set(metas.map(({ description }) => description)).size).toBe(
      metas.length,
    );
  });

  it('ramène les variantes d’une adresse à la même page', () => {
    expect(pageMeta('/stations/').canonical).toBe(
      'https://ou-skier.fr/stations',
    );
    expect(pageMeta('/').canonical).toBe('https://ou-skier.fr/');
  });

  it.each([
    '/jour/2026-12-27',
    '/planning',
    '/archives',
    '/station/inexistante',
    '/station/constructor',
    '/massif/inexistant',
    '/nimporte',
  ])('n’indexe pas %s', (path) =>
    expect(pageMeta(path).canonical).toBe(undefined),
  );

  it('garde l’accueil du build identique à celui de l’application', () => {
    const { title, description } = pageMeta('/');
    expect(shell).toContain(`<title>${title}</title>`);
    expect(shell.split(`content="${description}"`)).toHaveLength(3);
    // Sert aussi à `/jour/…` : il ne doit pas se dire page de référence.
    expect(shell).not.toContain('canonical');
  });

  it('écrit une page par adresse, avec son titre et son texte', async () => {
    const files = await staticFiles(shell);
    for (const path of listedPaths().filter((item) => item !== '/')) {
      expect(
        files[`${path.slice(1)}/index.html`] ?? files[`${path.slice(1)}.html`],
        path,
      ).toBeDefined();
    }
    expect(files['index.html']).toContain('Où skier\u00a0?</h1>');
    expect(files['index.html']).not.toContain('canonical');
    const page = files['station/chamrousse/index.html'];
    expect(page).toContain('<title>Chamrousse : neige, météo');
    expect(page).toContain(
      '<link rel="canonical" href="https://ou-skier.fr/station/chamrousse" />',
    );
    expect(page).toContain('href="/massif/belledonne"');
    expect(page).not.toContain('<div id="root"></div>');
    expect(files['stations.html']).toContain('href="/massif/vercors"');
    expect(files['sitemap.xml']?.match(/<loc>/g)).toHaveLength(
      listedPaths().length,
    );
  });

  it('annonce aux agents des adresses qui existent', async () => {
    const files = await staticFiles(shell);
    const llms = files['llms.txt']!;
    expect(llms).toMatch(/^# Où skier\n\n> /);
    const paths = [...llms.matchAll(/\]\(https:\/\/ou-skier\.fr([^)]*)\)/g)]
      .map(([, path]) => path!)
      .filter((path) => path !== '/skill.md');
    expect([...paths].sort()).toEqual([...listedPaths()].sort());

    const manifest = JSON.parse(files['.well-known/ard.json']!) as {
      entries: { url: string }[];
    };
    expect(files['.well-known/ai-catalog.json']).toBe(
      files['.well-known/ard.json'],
    );
    for (const { url } of manifest.entries) {
      expect(files[url.replace('https://ou-skier.fr/', '')]).toBeDefined();
    }
  });

  // Dessinée par l'application : si l'accueil change, ce fichier change aussi.
  it('écrit l’accueil avec le squelette de l’application', async () => {
    const home = (await staticFiles(shell))['index.html']!;
    const [app = '', text = ''] = home.split('<noscript>');
    // Frise, recommandation, autres disciplines : les composants de la page.
    for (const part of ['moment-crest', 'note-xl', 'measures', 'Autres disc']) {
      expect(app).toContain(part);
    }
    expect(app).toContain('data-depart');
    const script = /<script>(.*?)<\/script>/.exec(app)?.[1] ?? '';
    expect(script).toContain('ou-skier.departures');
    expect(() => new Function(script)).not.toThrow();
    // Rien de l'exemple n'est un lien : ni date, ni station inventée.
    expect(app).not.toMatch(/href="[^"]*(\?|exemple)/);
    expect(text).toContain('href="/massif/vercors"');
  });
});

describe('massifs', () => {
  it('ne citent que des stations du catalogue, une seule fois', () => {
    const ids = MASSIFS.flatMap(({ stationIds }) => stationIds);
    expect(ids.filter((id) => !STATIONS_BY_ID[id])).toEqual([]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('ont au moins deux stations intégrées', () => {
    for (const massif of MASSIFS) {
      expect(massifStations(massif).length, massif.id).toBeGreaterThan(1);
    }
  });

  it('laissent peu de stations sans massif', () => {
    const covered = MASSIFS.flatMap(({ stationIds }) => stationIds);
    expect(
      enabledStations()
        .map(({ id }) => id)
        .filter((id) => !covered.includes(id)),
    ).toEqual(['alpe-du-grand-serre', 'la-feclaz', 'plateau-de-retord']);
  });
});
