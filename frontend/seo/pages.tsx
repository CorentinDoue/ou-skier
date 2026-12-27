import {
  MASSIFS,
  MASSIFS_BY_ID,
  STATIONS_BY_ID,
  massifOf,
  massifStations,
} from '@ou-skier/shared';
import { QueryClient } from '@tanstack/react-query';
import { createMemoryHistory } from '@tanstack/react-router';
import { renderToString } from 'react-dom/server';
import { App } from '../src/App';
import { DEPARTURES_KEY } from '../src/prefs';
import { createAppRouter } from '../src/router';
import { agentFiles } from './agents';
import {
  SITE_URL,
  listedPaths,
  massifIntro,
  pageMeta,
  stationIntro,
} from '../src/seo';

/**
 * Pages HTML écrites au build, une par adresse du plan du site : leur titre,
 * leur description et un texte de présentation se lisent sans JavaScript. En
 * attendant l'application, elles montrent ce qu'elle affichera d'abord. Rien ici ne dépend des
 * conditions du jour : la page resterait figée jusqu'au déploiement suivant.
 */
const escape = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const link = (path: string, label: string): string =>
  `<a class="link" href="${path}">${escape(label)}</a>`;

const list = (links: string[]): string =>
  `<ul class="space-y-1">${links.map((item) => `<li>${item}</li>`).join('')}</ul>`;

const paragraph = (text: string): string => `<p>${escape(text)}</p>`;

const massifLinks = (): string[] =>
  MASSIFS.map(({ id, at }) => link(`/massif/${id}`, `Où skier ${at}`));

/** Titre et texte de présentation d'une page. */
const contentOf = (path: string): { heading: string; body: string } => {
  const [, kind, id = ''] = path.split('/');
  if (kind === 'station') {
    const station = STATIONS_BY_ID[id]!;
    const massif = massifOf(id);
    return {
      heading: station.name,
      body:
        paragraph(stationIntro(station)) +
        (massif
          ? `<p>${link(`/massif/${massif.id}`, `Où skier ${massif.at}`)}</p>`
          : ''),
    };
  }
  if (kind === 'massif') {
    const massif = MASSIFS_BY_ID[id]!;
    return {
      heading: `Où skier ${massif.at}\u00a0?`,
      body:
        paragraph(massifIntro(massif)) +
        list(
          massifStations(massif).map((station) =>
            link(`/station/${station.id}`, station.name),
          ),
        ),
    };
  }
  if (path === '/') {
    return {
      heading: 'Où skier\u00a0?',
      body:
        paragraph(pageMeta(path).description) +
        list([
          link('/stations', 'Toutes les stations'),
          link('/carte', 'Carte de la neige'),
          ...massifLinks(),
        ]),
    };
  }
  const { title, description } = pageMeta(path);
  return {
    heading: title.replace(/ \| .*$/, ''),
    body:
      paragraph(description) +
      (path === '/stations' ? list(massifLinks()) : ''),
  };
};

const swap = (html: string, from: RegExp, to: string): string => {
  if (!from.test(html)) throw new Error(`Introuvable dans la page : ${from}`);
  return html.replace(from, () => to);
};

/** L'application telle qu'elle s'affiche avant d'avoir reçu la moindre donnée. */
const renderApp = async (path: string): Promise<string> => {
  const router = createAppRouter(
    createMemoryHistory({ initialEntries: [path] }),
  );
  await router.load();
  return (
    renderToString(<App queryClient={new QueryClient()} router={router} />)
      // Les liens d'un moment portent la date du build, ou celle d'un exemple.
      .replace(/ href="[^"]*(\?|\/exemple)[^"]*"/g, '')
  );
};

/**
 * Avant que l'application ne démarre : le même fichier sert à d'autres adresses
 * (`index.html` à `/jour/…`, et partout avec le service worker), où il ne doit
 * pas clignoter ; et le départ choisi remplace celui par défaut.
 */
const inlineScript = (path: string): string =>
  `<script>(()=>{const root=document.getElementById('root');if((location.pathname.replace(/\\/$/,'')||'/')!==${JSON.stringify(path)}){root.textContent='';return}try{const name=JSON.parse(localStorage.getItem(${JSON.stringify(DEPARTURES_KEY)}))[0].name;if(name)for(const spot of root.querySelectorAll('[data-depart]'))spot.textContent=name}catch{}})()</script>`;

/**
 * Le contenu d'une page : son squelette, dessiné par l'application elle-même,
 * et son texte de présentation pour qui n'exécute pas JavaScript.
 */
const withContent = async (html: string, path: string): Promise<string> => {
  const { heading, body } = contentOf(path);
  return swap(
    html,
    /<div id="root"><\/div>/,
    `<div id="root">${await renderApp(path)}</div>${inlineScript(path)}
    <noscript><style>#root{display:none}</style><header class="masthead masthead-horizon px-4 pt-16"><h1 class="mx-auto max-w-2xl text-lg font-bold lg:max-w-7xl lg:text-2xl">${escape(heading)}</h1></header><main class="mx-auto max-w-2xl space-y-3 p-4 text-sm lg:max-w-7xl">${body}<p>Les notes et la météo du jour demandent JavaScript.</p></main></noscript>`,
  );
};

/** La page d'accueil du build, avec l'en-tête et le texte de `path`. */
const renderPage = async (shell: string, path: string): Promise<string> => {
  const { title, description, canonical = SITE_URL } = pageMeta(path);
  const content = (name: string, text: string): [RegExp, string] => [
    new RegExp(`<meta\\s+${name}\\s+content="[^"]*"\\s*/?>`),
    `<meta ${name} content="${escape(text)}" />`,
  ];
  const changes: [RegExp, string][] = [
    [
      /<title>[^<]*<\/title>/,
      `<title>${escape(title)}</title>\n    <link rel="canonical" href="${canonical}" />\n    <meta property="og:url" content="${canonical}" />`,
    ],
    content('name="description"', description),
    content('property="og:title"', title),
    content('property="og:description"', description),
  ];
  return changes.reduce(
    (html, [from, to]) => swap(html, from, to),
    await withContent(shell, path),
  );
};

const sitemap = (): string =>
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${listedPaths()
  .map((path) => `  <url><loc>${SITE_URL}${path}</loc></url>`)
  .join('\n')}
</urlset>
`;

/**
 * Fichiers à écrire dans le build. L'accueil n'a pas d'adresse de référence :
 * `index.html` sert aussi aux adresses sans page à elles. Une fiche va dans son
 * dossier et `/stations` dans `stations.html` : c'est là que SST les cherche.
 */
export const staticFiles = async (
  shell: string,
): Promise<Record<string, string>> => ({
  'index.html': await withContent(shell, '/'),
  'sitemap.xml': sitemap(),
  ...agentFiles(),
  ...Object.fromEntries(
    await Promise.all(
      listedPaths()
        .filter((path) => path !== '/')
        .map(async (path) => [
          path.lastIndexOf('/') > 0
            ? `${path.slice(1)}/index.html`
            : `${path.slice(1)}.html`,
          await renderPage(shell, path),
        ]),
    ),
  ),
});
