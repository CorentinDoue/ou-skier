import path from 'path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Où skier',
        short_name: 'Ski',
        description: 'Où skier, quel jour, et pour quelle pratique',
        lang: 'fr',
        display: 'standalone',
        theme_color: '#0f2a43',
        background_color: '#f4f7fa',
        icons: [
          {
            src: '/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/data\//],
        // La carte (Leaflet) n'est pas téléchargée d'avance : beaucoup de
        // visiteurs sur téléphone ne l'ouvrent pas. Gardée une fois ouverte.
        globIgnores: ['**/node_modules/**/*', '**/SnowMapSection-*'],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/SnowMapSection-.*\.(js|css)$/,
            handler: 'CacheFirst',
            options: { cacheName: 'carte', expiration: { maxEntries: 4 } },
          },
          {
            // Dernières prévisions gardées pour une consultation hors ligne.
            urlPattern: /\/data\/.*\.json$/,
            handler: 'NetworkFirst',
            options: { cacheName: 'forecast', networkTimeoutSeconds: 5 },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: { '~': path.resolve(__dirname, './src') },
  },
  server: { port: 3000 },
});
