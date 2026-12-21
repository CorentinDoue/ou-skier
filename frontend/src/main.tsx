import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import { PrefsProvider } from './prefs';
import { VariantProvider } from './variant';
import { router } from './router';

// Hors connexion, les fichiers déjà vus sont servis par le service worker : les
// requêtes partent donc toujours, au lieu d'attendre le retour du réseau.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { networkMode: 'always', refetchOnReconnect: true },
  },
});

/** Délai entre deux recherches d'une nouvelle version du site. */
const UPDATE_CHECK_MS = 60 * 60_000;

/** Nouvelle version installée, en attente d'un moment pour recharger. */
let updateWaiting = false;

/**
 * Recharge sur la nouvelle version à un moment où cela ne coupe rien : la
 * page n'est plus à l'écran, ou l'on change de page. Rouvrir l'application la
 * fait chercher une mise à jour ; la trouver ne doit pas, quelques secondes
 * plus tard, fermer la feuille ou replier la ligne que l'on vient d'ouvrir.
 */
const reloadWhenQuiet = (): void => {
  if (document.visibilityState === 'hidden') window.location.reload();
  else updateWaiting = true;
};
document.addEventListener('visibilitychange', () => {
  if (updateWaiting && document.visibilityState === 'hidden') {
    window.location.reload();
  }
});
router.subscribe('onResolved', ({ pathChanged }) => {
  if (updateWaiting && pathChanged) window.location.reload();
});
// En attendant, un morceau de l'ancienne version peut manquer au serveur :
// la nouvelle, rechargée, le remplace. Seulement dans ce cas : hors
// connexion, la carte (jamais téléchargée d'avance) échouerait à chaque
// rechargement, sans fin.
window.addEventListener('vite:preloadError', () => {
  if (updateWaiting) window.location.reload();
});

// Le site, installé comme une application, garde une copie de lui-même. Une
// application rouverte depuis l'arrière-plan n'est pas rechargée : sans ces
// vérifications, elle garderait l'ancienne version des heures après un
// déploiement. Une nouvelle version s'installe d'elle-même (autoUpdate) et
// s'affiche au prochain moment calme (voir `reloadWhenQuiet`).
registerSW({
  immediate: true,
  onNeedReload: reloadWhenQuiet,
  onRegisteredSW: (_url, registration) => {
    if (!registration) return;
    const check = (): void => {
      if (navigator.onLine) void registration.update();
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
    setInterval(check, UPDATE_CHECK_MS);
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <PrefsProvider>
        <VariantProvider>
          <RouterProvider router={router} />
        </VariantProvider>
      </PrefsProvider>
    </QueryClientProvider>
  </StrictMode>,
);
