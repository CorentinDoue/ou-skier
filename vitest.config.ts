import { defineConfig } from 'vitest/config';
import * as path from 'path';

export default defineConfig({
  test: {
    clearMocks: true,
    exclude: ['**/node_modules/**', '**/dist/**', '.sst/**'],
  },
  resolve: {
    alias: {
      '@functions': path.resolve(__dirname, './src/functions'),
      '@infra': path.resolve(__dirname, './infra'),
    },
  },
});
