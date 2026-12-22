import { defineConfig } from 'vitest/config';
import { coverage } from './vitest.coverage.js';

// Integration tests: one piece of the app (a repository) with the real thing
// it talks to (Postgres). Run with `npm run test:int`; they need Docker.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.int-spec.ts'],
    // Runs once before any test file, and its teardown once after the last:
    // starts a throwaway Postgres and builds its tables.
    globalSetup: ['./test/global-setup.ts'],
    // Runs in each test file before its tests: no SQL debug lines.
    setupFiles: ['./test/quiet-logs.ts'],
    // Every test file uses the same database, and each test empties the
    // tables before it starts. Two files running at once would empty each
    // other's tables halfway through a test, so they run one after another.
    fileParallelism: false,
    coverage: coverage('int'),
  },
});

