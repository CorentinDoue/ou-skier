import { defineConfig } from 'vitest/config';
import * as path from 'path';

export default defineConfig({
  test: {
    clearMocks: true,
    exclude: ['**/node_modules/**', '**/dist/**', '.sst/**'],
  },
  // Comme le site : pas d'import de React dans chaque fichier.
  esbuild: { jsx: 'automatic' },
  resolve: {
    alias: {
      '@functions': path.resolve(__dirname, './src/functions'),
      '@infra': path.resolve(__dirname, './infra'),
    },
  },
});
