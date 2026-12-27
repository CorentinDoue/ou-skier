import path from 'path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { staticPages } from './seo/plugin';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Où skier',
        short_name: 'Où skier',
        description: 'Où skier, quel jour, et pour quelle pratique',
        lang: 'fr',
        display: 'standalone',
        theme_color: '#0b357c',
        background_color: '#e9f0f9',
        icons: [
          {
            src: '/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: '/icon-maskable.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Avec la police, absente de la liste par défaut : elle manquerait hors
        // connexion.
        // Une seule page : l'application affiche toutes les adresses. Celles
        // écrites au build (seo/) ne servent qu'à une première visite.
        globPatterns: ['**/*.{js,css,woff2}', 'index.html'],
        // Ni les données, ni un fichier ouvert directement (plan du site, licence).
        navigateFallbackDenylist: [/^\/data\//, /\.[^/]+$/],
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
            // Pas les versions archivées : elles rempliraient l'appareil.
            urlPattern: /\/data\/(?!archive\/).*\.json$/,
            handler: 'NetworkFirst',
            options: { cacheName: 'forecast', networkTimeoutSeconds: 5 },
          },
        ],
      },
    }),
    staticPages(),
  ],
  resolve: {
    alias: { '~': path.resolve(__dirname, './src') },
  },
  server: { port: 3000 },
});
