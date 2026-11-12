import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // End-to-end tests boot the whole app, so they need the same variables
    // as `npm run start:dev`: read them from .env (prefix '' = all of them).
    env: loadEnv('test', process.cwd(), ''),
  },
});
