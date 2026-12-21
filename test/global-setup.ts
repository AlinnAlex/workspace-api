import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { execFileSync } from 'node:child_process';
import type { TestProject } from 'vitest/node';

// Vitest runs this once before the integration tests, and the function it
// returns once after them (vitest.config.int.ts).
export default async function setup(project: TestProject) {
  // A new, empty Postgres for this run only, the same image as compose.yaml.
  // Testcontainers picks a free port, and removes the container afterwards
  // even if the run crashes.
  const container = await new PostgreSqlContainer('postgres:18.6').start();
  const databaseUrl = container.getConnectionUri();

  // Build the tables the way production does: the migrations in
  // prisma/migrations, in order, with `migrate deploy`.
  execFileSync('node_modules/.bin/prisma', ['migrate', 'deploy'], {
    // The child gets our environment with one change: which database.
    // oxlint-disable-next-line node/no-process-env
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'ignore',
  });

  // Hand the address to the test files: inject('databaseUrl').
  project.provide('databaseUrl', databaseUrl);

  return async () => {
    await container.stop();
  };
}

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}
