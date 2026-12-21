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

// Le site, installé comme une application, garde une copie de lui-même. Une
// application rouverte depuis l'arrière-plan n'est pas rechargée : sans ces
// vérifications, elle garderait l'ancienne version des heures après un
// déploiement. Une nouvelle version trouvée recharge la page (autoUpdate).
registerSW({
  immediate: true,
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
