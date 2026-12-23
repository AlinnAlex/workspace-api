import type { ViteUserConfig } from 'vitest/config';

type Coverage = NonNullable<ViteUserConfig['test']>['coverage'];

/**
 * How `--coverage` measures one of the three test suites. Each writes a report
 * of its own, coverage/<suite>/lcov.info, because each runs different parts of
 * the app: the controllers, for example, only run in the end-to-end tests.
 */
export function coverage(suite: 'unit' | 'int' | 'e2e'): Coverage {
  return {
    provider: 'v8',
    reportsDirectory: `./coverage/${suite}`,
    // A table in the terminal for you, a file for other tools.
    reporter: ['text', 'lcov'],
    // Also the files no test imports, which count as not covered.
    include: ['src/**/*.ts'],
    exclude: [
      'src/generated/**',
      // Test code: the tests, and what they use.
      '**/*spec.ts',
      '**/*.fake.ts',
      '**/*.contract.ts',
      '**/*.builder.ts',
    ],
  };
}
