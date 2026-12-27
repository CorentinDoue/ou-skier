import { setupCollect } from '@functions/collect/config';
import { ARCHIVE_DAYS } from '@functions/collect/storage';
import { MASSIFS, enabledStations } from '@ou-skier/shared';
import { setupAlert } from './alert';
import { setupGithubDeploy } from './github';
import { notFoundInjection } from './notFound';
import { setupPreview } from './preview';

// Seul le préfixe `data/` de ce bucket est exposé, en lecture, via CloudFront.
export const dataBucket = new sst.aws.Bucket('Data', {
  access: 'cloudfront',
  // S3 efface lui-même les versions trop anciennes ; la liste, réécrite à
  // chaque publication, reste.
  lifecycle: [
    {
      id: 'expire-archive',
      prefix: 'data/archive/',
      expiresIn: `${ARCHIVE_DAYS} days`,
    },
  ],
});

// Domaine acheté sur Route 53 : SST crée le certificat (us-east-1, requis par
// CloudFront) et les enregistrements DNS dans la zone ou-skier.fr.
export const router = new sst.aws.Router('Router', {
  domain:
    $app.stage === 'prod'
      ? { name: 'ou-skier.fr', redirects: ['www.ou-skier.fr'] }
      : undefined,
  edge: {
    viewerRequest: {
      injection: notFoundInjection([
        ...MASSIFS.map(({ id }) => `/massif/${id}`),
        ...enabledStations().map(({ id }) => `/station/${id}`),
      ]),
    },
  },
});
router.routeBucket('/data', dataBucket);

// Le site ne charge que des fichiers statiques : les pages, écrites au build
// (frontend/seo/), et `data/forecast.json`.
// Il n'existe ni API ni URL de fonction : rien de coûteux ne peut être
// déclenché depuis le navigateur.
export const frontend = new sst.aws.StaticSite('Frontend', {
  path: 'frontend',
  build: {
    command: 'pnpm run build',
    output: 'dist',
  },
  router: { instance: router },
  assets: {
    // Cache d'un an seulement pour les fichiers dont le nom change avec le
    // contenu (dossier assets de Vite, workbox). Les autres (icône, manifeste,
    // service worker) gardent la même adresse : le navigateur doit les
    // revalider pour voir une nouvelle version.
    fileOptions: [
      {
        files: '**',
        cacheControl: 'max-age=0,no-cache,must-revalidate',
      },
      {
        files: ['assets/**', 'workbox-*.js'],
        cacheControl: 'max-age=31536000,public,immutable',
      },
      {
        // SST ne connaît pas `.md` et l'enverrait en fichier binaire, qu'un
        // navigateur télécharge au lieu de l'afficher.
        files: 'skill.md',
        cacheControl: 'max-age=0,no-cache,must-revalidate',
        contentType: 'text/markdown;charset=UTF-8',
      },
    ],
  },
});

const collectFunction = setupCollect({ dataBucket });
setupAlert({ collectFunction });

const githubDeploy = setupGithubDeploy();
export const githubDeployRole = githubDeploy?.role;

setupPreview({ dataBucket, githubProvider: githubDeploy?.provider });
