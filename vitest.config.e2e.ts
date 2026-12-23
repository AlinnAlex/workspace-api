import { defineConfig } from 'vitest/config';
import { coverage } from './vitest.coverage.js';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // The end-to-end tests get a Postgres of their own, started and built by
    // the same setup as the integration tests. Their files run at
    // the same time, against the same database: every test makes its own
    // organizations with unique slugs, so they don't collide.
    globalSetup: ['./test/global-setup.ts'],
    coverage: coverage('e2e'),
  },
});

