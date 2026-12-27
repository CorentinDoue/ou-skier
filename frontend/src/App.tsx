import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { PrefsProvider } from './prefs';
import type { createAppRouter } from './router';
import { VariantProvider } from './variant';

/** Toute l'application : la même dans le navigateur et au build (`seo/`). */
export const App = ({
  queryClient,
  router,
}: {
  queryClient: QueryClient;
  router: ReturnType<typeof createAppRouter>;
}) => (
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <PrefsProvider>
        <VariantProvider>
          <RouterProvider router={router} />
        </VariantProvider>
      </PrefsProvider>
    </QueryClientProvider>
  </StrictMode>
);
