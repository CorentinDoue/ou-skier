import { setupCollect } from '@functions/collect/config';

// Seul le préfixe `data/` de ce bucket est exposé, en lecture, via CloudFront.
export const dataBucket = new sst.aws.Bucket('Data', { access: 'cloudfront' });

export const router = new sst.aws.Router('Router');
router.routeBucket('/data', dataBucket);

// Le site ne charge que des fichiers statiques : la page et `data/forecast.json`.
// Il n'existe ni API ni URL de fonction : rien de coûteux ne peut être
// déclenché depuis le navigateur.
export const frontend = new sst.aws.StaticSite('Frontend', {
  path: 'frontend',
  build: {
    command: 'pnpm run build',
    output: 'dist',
  },
  router: { instance: router },
});

setupCollect({ dataBucket });
